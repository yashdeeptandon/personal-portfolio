import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { clearChallengeCookie } from "@/lib/auth/mfa/cookies";
import { invalidateUserChallenges } from "@/lib/auth/mfa/challenge";
import { mfaError, mfaJson } from "@/lib/auth/mfa/http";
import {
  disableTwoFactor,
  isTwoFactorDisableAllowed,
  loadMfaUser,
} from "@/lib/auth/mfa/account";
import {
  consumeStepUp,
  settingsPreamble,
  stepUpRequired,
} from "@/lib/auth/mfa/settingsFlow";
import { logAuthEvent, logSecurityEvent } from "@/lib/utils/logger";

/**
 * Turns 2FA off (requires a fresh step-up). 2FA is mandatory for admins, so
 * this is refused unless ALLOW_ADMIN_2FA_DISABLE=true — and even then the next
 * sign-in forces enrollment again, so it acts as a "reset". Revokes every
 * session, including this one.
 */
export const POST = withAdminAuth(async (req: NextRequest) => {
  const pre = await settingsPreamble(req);
  if ("response" in pre) return pre.response;

  if (!isTwoFactorDisableAllowed()) {
    logSecurityEvent("mfa_disable_refused", "medium", {
      userId: pre.userId,
      reason: "mandatory",
    });
    return mfaError(
      403,
      "Two-factor authentication is required for admin accounts. You can switch methods instead.",
    );
  }

  const user = await loadMfaUser(pre.userId);
  if (!user?.twoFactor?.enabled)
    return mfaError(400, "Two-factor authentication is not enabled.");
  if (!(await consumeStepUp(req, pre.userId))) return stepUpRequired();

  await disableTwoFactor(pre.userId);
  await invalidateUserChallenges(pre.userId);
  logAuthEvent("mfa_disabled", pre.userId, user.email, {});

  const res = mfaJson({ success: true, signedOut: true });
  clearChallengeCookie(res, "stepup");
  return res;
});
