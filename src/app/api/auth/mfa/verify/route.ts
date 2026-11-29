import { NextRequest } from "next/server";
import { getClientIP } from "@/lib/utils/response";
import { codeSchema } from "@/lib/validation/mfa";
import { loadChallenge, updatePending } from "@/lib/auth/mfa/challenge";
import { readChallengeCookie } from "@/lib/auth/mfa/cookies";
import { hit } from "@/lib/auth/mfa/rateLimits";
import {
  guardMfaRequest,
  mfaError,
  mfaJson,
  readBody,
  safeRoute,
  tooMany,
  userAgentOf,
} from "@/lib/auth/mfa/http";
import {
  restartResponse,
  verifyFailureResponse,
  verifyOrConflict,
} from "@/lib/auth/mfa/flow";
import { decryptUserTotpSecret, loadMfaUser } from "@/lib/auth/mfa/account";
import { verifyFactor, type FactorType } from "@/lib/auth/mfa/verify";

/**
 * Step 2 of admin sign-in: verify the second factor for the login challenge.
 *
 * - Enrolled account: email OTP / TOTP (per configured method) or a recovery
 *   code → challenge becomes `verified`; the client then calls NextAuth
 *   `signIn("credentials")`, which redeems it for a session.
 * - Account without 2FA (mandatory enrollment): the email OTP proves the
 *   registered mailbox → next step is choosing a method (/enroll).
 */
export const POST = safeRoute("mfa_verify", async (req: NextRequest) => {
  const blocked = guardMfaRequest(req);
  if (blocked) return blocked;

  const body = await readBody(req, codeSchema);
  if (!body) return mfaError(400, "Enter a valid code.");

  const ip = getClientIP(req);
  const ipLimit = await hit("verifyPerIp", ip);
  if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSec);

  const ch = await loadChallenge(
    readChallengeCookie(req, "login"),
    "login",
    userAgentOf(req),
  );
  if (!ch) return restartResponse("login");

  const userLimit = await hit("verifyPerUser", String(ch.userId));
  if (!userLimit.ok) return tooMany(userLimit.retryAfterSec);

  const user = await loadMfaUser(ch.userId);
  if (!user || !user.isActive || user.role !== "admin")
    return restartResponse("login");

  // --- Mandatory enrollment: prove the mailbox first -----------------------
  if (ch.needsEnrollment) {
    if (ch.mailboxVerified)
      return mfaError(409, "Email already verified. Choose a sign-in method.");
    if (body.type !== "otp")
      return mfaError(400, "Enter the code we emailed you.");
    const outcome = await verifyFactor({
      challenge: ch,
      type: "otp",
      code: body.code,
    });
    if (!outcome.ok) return verifyFailureResponse(outcome, "login");
    const moved = await updatePending(ch._id, {
      mailboxVerified: true,
      otpHash: null,
      otpExpiresAt: null,
    });
    if (!moved) return restartResponse("login");
    return mfaJson({ success: true, step: "choose-method" });
  }

  // --- Enrolled account ------------------------------------------------------
  const method = user.twoFactor?.enabled ? user.twoFactor.method : null;
  if (!method || method !== ch.method) return restartResponse("login");

  const allowed: FactorType[] =
    method === "email" ? ["otp", "recovery"] : ["totp", "recovery"];
  if (!allowed.includes(body.type))
    return mfaError(400, "That kind of code isn't valid here.");

  let totp;
  if (body.type === "totp") {
    const secret = decryptUserTotpSecret(user);
    if (!secret) return restartResponse("login");
    totp = {
      secret,
      afterStep: user.twoFactor?.totpLastStep ?? null,
      persistStep: true,
    };
  }

  const outcome = await verifyFactor({
    challenge: ch,
    type: body.type,
    code: body.code,
    totp,
  });
  if (!outcome.ok) return verifyFailureResponse(outcome, "login");

  // Conditional pending → verified: a concurrent duplicate can't verify twice.
  {
    const conflict = await verifyOrConflict(ch._id, "login");
    if (conflict) return conflict;
  }
  return mfaJson({
    success: true,
    step: "complete",
    usedRecoveryCode: body.type === "recovery",
  });
});
