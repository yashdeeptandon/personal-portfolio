import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import AuthChallenge, { type IAuthChallenge } from "@/models/AuthChallenge";
import type { Types } from "mongoose";
import { markVerified } from "./challenge";
import type { NextResponse } from "next/server";
import { clearChallengeCookie } from "./cookies";
import { mfaError } from "./http";
import type { VerifyOutcome } from "./verify";

/**
 * Shared bits of the login / settings flows.
 */

let dummyHash: Promise<string> | null = null;
/**
 * bcrypt hash of a random string, compared against when the email is unknown,
 * so "no such user" costs the same time as "wrong password" (no timing oracle
 * for account enumeration).
 */
export function getDummyHash(): Promise<string> {
  dummyHash ??= bcrypt.hash(randomBytes(16).toString("hex"), 12);
  return dummyHash;
}

export function challengeView(ch: IAuthChallenge) {
  return {
    expiresAt: ch.expiresAt.toISOString(),
    otpExpiresAt: ch.otpExpiresAt ? new Date(ch.otpExpiresAt).toISOString() : null,
    resendAvailableAt: ch.otpSentAt ? new Date(new Date(ch.otpSentAt).getTime() + 60_000).toISOString() : null,
    attemptsRemaining: Math.max(0, ch.maxAttempts - ch.attempts),
  };
}

/** Maps a failed verification to a response. Locked/gone challenges clear their cookie. */
export function verifyFailureResponse(
  outcome: Extract<VerifyOutcome, { ok: false }>,
  purpose: IAuthChallenge["purpose"]
): NextResponse {
  // Duplicate of a request that already succeeded: keep the cookie so the
  // winning request can still complete sign-in.
  if (outcome.reason === "already_verified") return alreadyVerifiedResponse();
  if (outcome.reason === "locked" || outcome.reason === "gone") {
    const res = mfaError(
      401,
      outcome.reason === "locked"
        ? "Too many incorrect codes. Please start again."
        : "This verification has expired. Please start again.",
      { restart: true, attemptsRemaining: 0 }
    );
    clearChallengeCookie(res, purpose);
    return res;
  }
  return mfaError(
    401,
    outcome.reason === "expired" ? "That code has expired. Request a new one." : "Incorrect code.",
    { attemptsRemaining: outcome.remaining ?? 0 }
  );
}

export const alreadyVerifiedResponse = () =>
  mfaError(409, "Already verified.", { alreadyVerified: true });

export const restartResponse = (purpose: IAuthChallenge["purpose"], message = "This verification has expired. Please start again.") => {
  const res = mfaError(401, message, { restart: true });
  clearChallengeCookie(res, purpose);
  return res;
};

/**
 * pending → verified, or the response to send when that lost a race: a
 * duplicate of a request that already won gets 409 (cookie kept), anything
 * else means the challenge is gone (restart).
 */
export async function verifyOrConflict(
  id: Types.ObjectId,
  purpose: IAuthChallenge["purpose"],
  extra: Record<string, unknown> = {}
): Promise<NextResponse | null> {
  if (await markVerified(id, extra)) return null;
  const current = await AuthChallenge.findById(id).select("status expiresAt").lean<IAuthChallenge | null>();
  if (current?.status === "verified" && current.expiresAt > new Date()) return alreadyVerifiedResponse();
  return restartResponse(purpose);
}
