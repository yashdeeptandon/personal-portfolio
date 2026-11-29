import { NextRequest } from "next/server";
import { getClientIP } from "@/lib/utils/response";
import { plainCodeSchema } from "@/lib/validation/mfa";
import { loadChallenge } from "@/lib/auth/mfa/challenge";
import { readChallengeCookie } from "@/lib/auth/mfa/cookies";
import { hit } from "@/lib/auth/mfa/rateLimits";
import { decryptSecret } from "@/lib/auth/mfa/crypto";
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
import {
  activateTwoFactor,
  loadMfaUser,
  totpAad,
} from "@/lib/auth/mfa/account";
import { verifyFactor } from "@/lib/auth/mfa/verify";
import { logAuthEvent } from "@/lib/utils/logger";

/**
 * Confirms authenticator-app enrollment during sign-in: a valid code from the
 * app proves it holds the secret. Only then is TOTP 2FA enabled.
 */
export const POST = safeRoute(
  "mfa_enroll_confirm",
  async (req: NextRequest) => {
    const blocked = guardMfaRequest(req);
    if (blocked) return blocked;

    const body = await readBody(req, plainCodeSchema);
    if (!body) return mfaError(400, "Enter the 6-digit code from your app.");

    const ipLimit = await hit("verifyPerIp", getClientIP(req));
    if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSec);

    const ch = await loadChallenge(
      readChallengeCookie(req, "login"),
      "login",
      userAgentOf(req),
    );
    if (!ch) return restartResponse("login");
    if (
      !ch.needsEnrollment ||
      !ch.mailboxVerified ||
      ch.enrollMethod !== "totp" ||
      !ch.pendingTotpSecretEnc
    ) {
      return mfaError(409, "Start authenticator setup first.");
    }

    const userLimit = await hit("verifyPerUser", String(ch.userId));
    if (!userLimit.ok) return tooMany(userLimit.retryAfterSec);

    const user = await loadMfaUser(ch.userId);
    if (
      !user ||
      !user.isActive ||
      user.role !== "admin" ||
      user.twoFactor?.enabled
    )
      return restartResponse("login");

    const secret = decryptSecret(ch.pendingTotpSecretEnc, totpAad(user._id));
    const outcome = await verifyFactor({
      challenge: ch,
      type: "totp",
      code: body.code,
      totp: { secret, afterStep: null, persistStep: false },
    });
    if (!outcome.ok) return verifyFailureResponse(outcome, "login");

    const secretEnc = ch.pendingTotpSecretEnc;
    {
      const conflict = await verifyOrConflict(ch._id, "login");
      if (conflict) return conflict;
    }
    const { recoveryCodes } = await activateTwoFactor(
      String(user._id),
      "totp",
      {
        totpSecretEnc: secretEnc,
        totpStep: outcome.totpStep ?? null,
        forceNewRecoveryCodes: true,
      },
    );
    logAuthEvent("mfa_enabled", String(user._id), user.email, {
      method: "totp",
      via: "login_enrollment",
    });
    return mfaJson({ success: true, step: "complete", recoveryCodes });
  },
);
