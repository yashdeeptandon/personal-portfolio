import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { withAdminAuth } from "@/middleware/adminAuth";
import { passwordSchema } from "@/lib/validation/mfa";
import { CHALLENGE_TTL_MS, createChallenge } from "@/lib/auth/mfa/challenge";
import { setChallengeCookie } from "@/lib/auth/mfa/cookies";
import { issueEmailOtp } from "@/lib/auth/mfa/emailOtp";
import { mfaError, mfaJson, readBody, userAgentOf } from "@/lib/auth/mfa/http";
import { challengeView } from "@/lib/auth/mfa/flow";
import { loadMfaUser, maskEmail } from "@/lib/auth/mfa/account";
import { settingsPreamble } from "@/lib/auth/mfa/settingsFlow";
import { getClientIP } from "@/lib/utils/response";
import { logSecurityEvent } from "@/lib/utils/logger";

/**
 * Step-up re-authentication, part 1: the password. On success a `stepup`
 * challenge is created and the current second factor is requested (email
 * code sent, or authenticator code asked for). Sensitive 2FA changes
 * require the resulting verified step-up.
 */
export const POST = withAdminAuth(async (req: NextRequest) => {
  const pre = await settingsPreamble(req);
  if ("response" in pre) return pre.response;

  const body = await readBody(req, passwordSchema);
  if (!body) return mfaError(400, "Enter your password.");

  const user = await loadMfaUser(pre.userId, true);
  if (!user?.password) return mfaError(401, "Unauthorized");
  if (!(await bcrypt.compare(body.password, user.password))) {
    logSecurityEvent("mfa_stepup_password_failed", "medium", {
      userId: pre.userId,
      ip: getClientIP(req),
    });
    return mfaError(401, "Incorrect password.");
  }

  const enabled = !!user.twoFactor?.enabled && !!user.twoFactor.method;
  const method = enabled ? user.twoFactor!.method! : null;
  const { token, challenge } = await createChallenge({
    userId: pre.userId,
    purpose: "stepup",
    method,
    // No second factor configured (only possible if 2FA was reset): password suffices.
    status: enabled ? "pending" : "verified",
    userAgent: userAgentOf(req),
    ip: getClientIP(req),
  });

  let view = challengeView(challenge);
  let delivery: "sent" | "failed" | "none" = "none";
  if (method === "email") {
    const sent = await issueEmailOtp(challenge, user.email, "stepup");
    delivery = sent.ok ? "sent" : "failed";
    if (sent.ok) {
      view = {
        ...view,
        otpExpiresAt: sent.expiresAt.toISOString(),
        resendAvailableAt: sent.resendAvailableAt.toISOString(),
      };
    }
  }

  const res = mfaJson({
    success: true,
    step: enabled ? "verify" : "complete",
    method,
    maskedEmail: maskEmail(user.email),
    delivery,
    ...view,
  });
  setChallengeCookie(res, "stepup", token, CHALLENGE_TTL_MS.stepup);
  return res;
});
