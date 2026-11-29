import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { clearChallengeCookie } from "@/lib/auth/mfa/cookies";
import { mfaError, mfaJson } from "@/lib/auth/mfa/http";
import { loadMfaUser } from "@/lib/auth/mfa/account";
import { regenerateRecoveryCodes } from "@/lib/auth/mfa/recovery";
import {
  consumeStepUp,
  settingsPreamble,
  stepUpRequired,
} from "@/lib/auth/mfa/settingsFlow";
import { logAuthEvent } from "@/lib/utils/logger";

/**
 * Regenerates recovery codes (requires a fresh step-up). All previous codes
 * stop working; the new ones are returned exactly once.
 */
export const POST = withAdminAuth(async (req: NextRequest) => {
  const pre = await settingsPreamble(req);
  if ("response" in pre) return pre.response;

  const user = await loadMfaUser(pre.userId);
  if (!user?.twoFactor?.enabled)
    return mfaError(400, "Two-factor authentication is not enabled.");
  if (!(await consumeStepUp(req, pre.userId))) return stepUpRequired();

  const codes = await regenerateRecoveryCodes(pre.userId);
  logAuthEvent("mfa_recovery_codes_regenerated", pre.userId, user.email, {
    count: codes.length,
  });

  const res = mfaJson({ success: true, recoveryCodes: codes });
  clearChallengeCookie(res, "stepup");
  return res;
});
