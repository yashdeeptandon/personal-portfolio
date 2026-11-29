import AuthChallenge, { IAuthChallenge } from "@/models/AuthChallenge";
import { sendTwoFactorCode } from "@/services/email/service";
import { generateNumericOtp, macHash, safeEqualHex } from "./crypto";
import { hit } from "./rateLimits";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_SENDS = 5;
export const OTP_CODE_PATTERN = /^\d{6}$/;

/** Bound to the challenge id: a code is meaningless outside its challenge. */
const otpHash = (challengeId: string, code: string) => macHash("email-otp", `${challengeId}:${code}`);

export type IssueResult =
  | { ok: true; sentAt: Date; expiresAt: Date; resendAvailableAt: Date }
  | { ok: false; reason: "cooldown" | "limit" | "gone" | "send_failed"; retryAfterSec?: number };

/**
 * Generates a fresh OTP for `challenge`, atomically replacing any previous
 * one (so an older emailed code stops working immediately), and emails it.
 * Enforces a per-challenge resend cooldown and send cap, plus a per-user
 * hourly cap. The plaintext code exists only in memory and in the email.
 */
export async function issueEmailOtp(
  challenge: Pick<IAuthChallenge, "_id" | "userId">,
  to: string,
  purpose: "login" | "enroll" | "stepup"
): Promise<IssueResult> {
  const now = new Date();
  const code = generateNumericOtp();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  const updated = await AuthChallenge.findOneAndUpdate(
    {
      _id: challenge._id,
      status: "pending",
      expiresAt: { $gt: now },
      sendCount: { $lt: OTP_MAX_SENDS },
      $or: [{ otpSentAt: null }, { otpSentAt: { $lte: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS) } }],
    },
    {
      $set: { otpHash: otpHash(String(challenge._id), code), otpExpiresAt: expiresAt, otpSentAt: now },
      $inc: { sendCount: 1 },
    },
    { new: true }
  ).lean<IAuthChallenge | null>();

  if (!updated) {
    const current = await AuthChallenge.findById(challenge._id).lean<IAuthChallenge | null>();
    if (!current || current.status !== "pending" || current.expiresAt <= now) return { ok: false, reason: "gone" };
    if (current.sendCount >= OTP_MAX_SENDS) return { ok: false, reason: "limit" };
    const wait = current.otpSentAt ? current.otpSentAt.getTime() + OTP_RESEND_COOLDOWN_MS - now.getTime() : 0;
    return { ok: false, reason: "cooldown", retryAfterSec: Math.max(1, Math.ceil(wait / 1000)) };
  }

  const userLimit = await hit("sendPerUser", String(challenge.userId));
  if (!userLimit.ok) {
    // Withdraw the code we just stored; nothing was sent.
    await AuthChallenge.updateOne({ _id: challenge._id }, { $set: { otpHash: null, otpExpiresAt: null } });
    return { ok: false, reason: "limit", retryAfterSec: userLimit.retryAfterSec };
  }

  const res = await sendTwoFactorCode({ to, code, purpose, expiresInMinutes: OTP_TTL_MS / 60000 });
  if (!res.success) {
    // Undelivered code: drop it and lift the cooldown so "resend" works at
    // once. sendCount stays incremented, so failures still count toward the cap.
    await AuthChallenge.updateOne(
      { _id: challenge._id, otpSentAt: now },
      { $set: { otpHash: null, otpExpiresAt: null, otpSentAt: null } }
    );
    return { ok: false, reason: "send_failed" };
  }

  return {
    ok: true,
    sentAt: now,
    expiresAt,
    resendAvailableAt: new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS),
  };
}

/** Pure check of `code` against the challenge's current OTP (after an attempt was reserved). */
export function emailOtpMatches(challenge: IAuthChallenge, code: string, now = new Date()): "ok" | "invalid" | "expired" {
  if (!challenge.otpHash || !challenge.otpExpiresAt) return "invalid";
  if (challenge.otpExpiresAt <= now) return "expired";
  if (!OTP_CODE_PATTERN.test(code)) return "invalid";
  return safeEqualHex(otpHash(String(challenge._id), code), challenge.otpHash) ? "ok" : "invalid";
}
