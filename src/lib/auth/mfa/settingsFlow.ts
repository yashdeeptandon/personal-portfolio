import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/config";
import type { ChallengePurpose, IAuthChallenge } from "@/models/AuthChallenge";
import { CHALLENGE_TTL_MS, consumeVerified, createChallenge, loadChallenge } from "./challenge";
import { clearChallengeCookie, readChallengeCookie, setChallengeCookie } from "./cookies";
import { issueEmailOtp } from "./emailOtp";
import { guardMfaRequest, mfaError, mfaJson, userAgentOf } from "./http";
import { hit } from "./rateLimits";
import { restartResponse } from "./flow";

/**
 * Helpers for the authenticated 2FA settings routes (/api/admin/security/2fa/*).
 * Those routes are wrapped in `withAdminAuth`; this adds the strict origin
 * check and binds every challenge to the session's user.
 */

export async function sessionUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

/** Origin + config guard, session user, and the per-user sensitive-op limit. */
export async function settingsPreamble(
  req: NextRequest,
  opts: { limit?: boolean } = {}
): Promise<{ userId: string } | { response: NextResponse }> {
  const blocked = guardMfaRequest(req);
  if (blocked) return { response: blocked };
  const userId = await sessionUserId();
  if (!userId) return { response: mfaError(401, "Unauthorized") };
  if (opts.limit !== false) {
    const limit = await hit("sensitivePerUser", userId);
    if (!limit.ok) {
      return { response: mfaError(429, "Too many security changes. Please wait and try again.", {}, limit.retryAfterSec) };
    }
  }
  return { userId };
}

/** Loads a pending challenge for `purpose` that belongs to `userId`. */
export async function loadOwnChallenge(
  req: NextRequest,
  purpose: ChallengePurpose,
  userId: string
): Promise<IAuthChallenge | null> {
  const ch = await loadChallenge(readChallengeCookie(req, purpose), purpose, userAgentOf(req));
  return ch && String(ch.userId) === userId ? ch : null;
}

/**
 * Redeems the verified step-up (re-authentication) exactly once. Every
 * sensitive operation calls this first; without a fresh step-up (password
 * + current second factor, ≤5 min old) nothing changes.
 */
export async function consumeStepUp(req: NextRequest, userId: string): Promise<boolean> {
  const ch = await consumeVerified(readChallengeCookie(req, "stepup"), ["stepup"], userAgentOf(req));
  return !!ch && String(ch.userId) === userId;
}

export const stepUpRequired = () => {
  const res = mfaError(403, "Please confirm your identity first.", { stepUpRequired: true });
  clearChallengeCookie(res, "stepup");
  return res;
};

/**
 * After a 2FA change bumped sessionVersion (revoking every session), mint a
 * single-use, 60-second `reissue` challenge so *this* browser can get a fresh
 * session via `signIn("credentials")` without signing in again.
 */
export async function attachReissue(res: NextResponse, req: NextRequest, userId: string): Promise<void> {
  const { token } = await createChallenge({
    userId,
    purpose: "reissue",
    status: "verified",
    userAgent: userAgentOf(req),
  });
  setChallengeCookie(res, "reissue", token, CHALLENGE_TTL_MS.reissue);
}

/** Shared "resend email code" for step-up / enroll challenges. */
export async function resendForPurpose(
  req: NextRequest,
  purpose: "stepup" | "enroll",
  userId: string,
  email: string
): Promise<NextResponse> {
  const ch = await loadOwnChallenge(req, purpose, userId);
  if (!ch) return restartResponse(purpose);
  if (ch.method !== "email") return mfaError(400, "No email code is needed for this step.");
  const sent = await issueEmailOtp(ch, email, purpose);
  if (!sent.ok) {
    if (sent.reason === "gone") return restartResponse(purpose);
    if (sent.reason === "cooldown" || sent.reason === "limit") {
      return mfaError(429, "Please wait before requesting another code.", { retryAfterSec: sent.retryAfterSec }, sent.retryAfterSec);
    }
    return mfaError(502, "We couldn't send the code. Please try again shortly.");
  }
  return mfaJson({
    success: true,
    otpExpiresAt: sent.expiresAt.toISOString(),
    resendAvailableAt: sent.resendAvailableAt.toISOString(),
  });
}
