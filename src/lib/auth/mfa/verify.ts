import AuthChallenge, { IAuthChallenge } from "@/models/AuthChallenge";
import { logSecurityEvent } from "@/lib/utils/logger";
import { recordFailure, reserveAttempt } from "./challenge";
import { emailOtpMatches } from "./emailOtp";
import { consumeRecoveryCode } from "./recovery";
import { verifyTotp } from "./totp";
import { consumeTotpStep } from "./account";

export type FactorType = "otp" | "totp" | "recovery";

export interface TotpContext {
  /** Base32 secret to verify against (active secret, or the pending enrollment secret). */
  secret: string;
  /** Last accepted step for this secret (replay guard). */
  afterStep?: number | null;
  /** True for the account's active secret: persist the step atomically. */
  persistStep: boolean;
}

export type VerifyOutcome =
  | { ok: true; challenge: IAuthChallenge; totpStep?: number }
  | { ok: false; reason: "invalid" | "expired" | "locked" | "gone" | "already_verified"; remaining?: number };

/**
 * Checks one second-factor code against a pending challenge. Every call
 * burns one attempt from the challenge first (atomically), so brute force is
 * capped at `maxAttempts` per challenge regardless of concurrency; the
 * challenge locks when the cap is hit. Does NOT change challenge status on
 * success — callers decide what success unlocks (verified, next step, …).
 *
 * Codes are never logged.
 */
export async function verifyFactor(params: {
  challenge: IAuthChallenge;
  type: FactorType;
  code: string;
  totp?: TotpContext;
}): Promise<VerifyOutcome> {
  const { challenge, type, code } = params;
  const reserved = await reserveAttempt(challenge._id);
  if (!reserved) {
    const current = await AuthChallenge.findById(challenge._id).select("status attempts maxAttempts expiresAt").lean<IAuthChallenge | null>();
    if (current && current.status === "pending" && current.attempts >= current.maxAttempts) {
      await recordFailure(current);
      return { ok: false, reason: "locked", remaining: 0 };
    }
    // A concurrent duplicate already verified this challenge (double submit).
    if (current?.status === "verified" && current.expiresAt > new Date()) return { ok: false, reason: "already_verified" };
    return { ok: false, reason: current?.status === "locked" ? "locked" : "gone" };
  }

  let ok = false;
  let expired = false;
  let totpStep: number | undefined;

  if (type === "otp") {
    const r = emailOtpMatches(reserved, code);
    ok = r === "ok";
    expired = r === "expired";
  } else if (type === "totp" && params.totp) {
    const step = verifyTotp(params.totp.secret, code, { afterStep: params.totp.afterStep });
    if (step !== null) {
      ok = params.totp.persistStep ? await consumeTotpStep(reserved.userId, step) : true;
      if (ok) totpStep = step;
    }
  } else if (type === "recovery") {
    ok = await consumeRecoveryCode(String(reserved.userId), code);
    if (ok) {
      logSecurityEvent("mfa_recovery_code_used", "high", { userId: String(reserved.userId), purpose: reserved.purpose });
    }
  }

  if (ok) return { ok: true, challenge: reserved, totpStep };

  const remaining = await recordFailure(reserved);
  logSecurityEvent("mfa_verification_failed", remaining === 0 ? "high" : "medium", {
    userId: String(reserved.userId),
    purpose: reserved.purpose,
    factor: type,
    remaining,
    expired,
  });
  if (remaining === 0) return { ok: false, reason: "locked", remaining: 0 };
  return { ok: false, reason: expired ? "expired" : "invalid", remaining };
}
