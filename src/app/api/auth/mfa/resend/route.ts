import { NextRequest } from "next/server";
import { getClientIP } from "@/lib/utils/response";
import { loadChallenge } from "@/lib/auth/mfa/challenge";
import { issueEmailOtp } from "@/lib/auth/mfa/emailOtp";
import { readChallengeCookie } from "@/lib/auth/mfa/cookies";
import { hit } from "@/lib/auth/mfa/rateLimits";
import {
  guardMfaRequest,
  mfaError,
  mfaJson,
  safeRoute,
  tooMany,
  userAgentOf,
} from "@/lib/auth/mfa/http";
import { restartResponse } from "@/lib/auth/mfa/flow";
import { loadMfaUser } from "@/lib/auth/mfa/account";

/**
 * Re-sends the email OTP for the current login challenge. The new code
 * replaces the old one (old code stops working). Cooldown + caps enforced in
 * `issueEmailOtp`; per-IP cap here.
 */
export const POST = safeRoute("mfa_resend", async (req: NextRequest) => {
  const blocked = guardMfaRequest(req);
  if (blocked) return blocked;

  const ipLimit = await hit("verifyPerIp", getClientIP(req));
  if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSec);

  const ch = await loadChallenge(
    readChallengeCookie(req, "login"),
    "login",
    userAgentOf(req),
  );
  if (!ch) return restartResponse("login");
  if (ch.method !== "email" || (ch.needsEnrollment && ch.mailboxVerified)) {
    return mfaError(400, "No email code is needed for this step.");
  }

  const user = await loadMfaUser(ch.userId);
  if (!user || !user.isActive) return restartResponse("login");

  const sent = await issueEmailOtp(
    ch,
    user.email,
    ch.needsEnrollment ? "enroll" : "login",
  );
  if (!sent.ok) {
    if (sent.reason === "gone") return restartResponse("login");
    if (sent.reason === "cooldown")
      return mfaError(
        429,
        "Please wait before requesting another code.",
        { retryAfterSec: sent.retryAfterSec },
        sent.retryAfterSec,
      );
    if (sent.reason === "limit")
      return mfaError(
        429,
        "Too many codes requested. Please sign in again later.",
        { retryAfterSec: sent.retryAfterSec },
      );
    return mfaError(
      502,
      "We couldn't send the code. Please try again shortly.",
    );
  }
  return mfaJson({
    success: true,
    otpExpiresAt: sent.expiresAt.toISOString(),
    resendAvailableAt: sent.resendAvailableAt.toISOString(),
  });
});
