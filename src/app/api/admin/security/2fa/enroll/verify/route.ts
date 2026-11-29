import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { plainCodeSchema } from "@/lib/validation/mfa";
import { invalidateUserChallenges } from "@/lib/auth/mfa/challenge";
import { clearChallengeCookie } from "@/lib/auth/mfa/cookies";
import { decryptSecret } from "@/lib/auth/mfa/crypto";
import { mfaError, mfaJson, readBody } from "@/lib/auth/mfa/http";
import {
  restartResponse,
  verifyFailureResponse,
  verifyOrConflict,
} from "@/lib/auth/mfa/flow";
import {
  activateTwoFactor,
  loadMfaUser,
  totpAad,
} from "@/lib/auth/mfa/account";
import {
  attachReissue,
  loadOwnChallenge,
  settingsPreamble,
} from "@/lib/auth/mfa/settingsFlow";
import { verifyFactor } from "@/lib/auth/mfa/verify";
import { hit } from "@/lib/auth/mfa/rateLimits";
import { logAuthEvent } from "@/lib/utils/logger";

/**
 * Confirms the new method with a code from it, then switches the account
 * over. Bumps sessionVersion (all other sessions revoked) and attaches a
 * one-time reissue cookie so this browser can refresh its own session.
 */
export const POST = withAdminAuth(async (req: NextRequest) => {
  const pre = await settingsPreamble(req, { limit: false });
  if ("response" in pre) return pre.response;

  const body = await readBody(req, plainCodeSchema);
  if (!body) return mfaError(400, "Enter the 6-digit code.");

  const limit = await hit("verifyPerUser", pre.userId);
  if (!limit.ok)
    return mfaError(
      429,
      "Too many attempts. Please wait and try again.",
      {},
      limit.retryAfterSec,
    );

  const ch = await loadOwnChallenge(req, "enroll", pre.userId);
  if (!ch || !ch.enrollMethod) return restartResponse("enroll");
  const user = await loadMfaUser(pre.userId);
  if (!user) return mfaError(401, "Unauthorized");

  let totpStep: number | null = null;
  if (ch.enrollMethod === "totp") {
    if (!ch.pendingTotpSecretEnc) return restartResponse("enroll");
    const secret = decryptSecret(ch.pendingTotpSecretEnc, totpAad(user._id));
    const outcome = await verifyFactor({
      challenge: ch,
      type: "totp",
      code: body.code,
      totp: { secret, afterStep: null, persistStep: false },
    });
    if (!outcome.ok) return verifyFailureResponse(outcome, "enroll");
    totpStep = outcome.totpStep ?? null;
  } else {
    const outcome = await verifyFactor({
      challenge: ch,
      type: "otp",
      code: body.code,
    });
    if (!outcome.ok) return verifyFailureResponse(outcome, "enroll");
  }

  {
    const conflict = await verifyOrConflict(ch._id, "enroll");
    if (conflict) return conflict;
  }

  const previous = user.twoFactor?.enabled ? user.twoFactor.method : null;
  const { recoveryCodes } = await activateTwoFactor(
    pre.userId,
    ch.enrollMethod,
    {
      totpSecretEnc:
        ch.enrollMethod === "totp" ? ch.pendingTotpSecretEnc : null,
      totpStep,
    },
  );
  // Outstanding login / step-up challenges were created under the old method.
  await invalidateUserChallenges(pre.userId, ["login", "stepup", "enroll"]);

  logAuthEvent(
    previous ? "mfa_method_changed" : "mfa_enabled",
    pre.userId,
    user.email,
    {
      from: previous,
      to: ch.enrollMethod,
    },
  );

  const res = mfaJson({
    success: true,
    method: ch.enrollMethod,
    recoveryCodes,
    reissue: true,
  });
  clearChallengeCookie(res, "enroll");
  await attachReissue(res, req, pre.userId);
  return res;
});
