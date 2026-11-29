import { NextRequest } from "next/server";
import { methodSchema } from "@/lib/validation/mfa";
import { loadChallenge, updatePending } from "@/lib/auth/mfa/challenge";
import { readChallengeCookie } from "@/lib/auth/mfa/cookies";
import { hit } from "@/lib/auth/mfa/rateLimits";
import { encryptSecret } from "@/lib/auth/mfa/crypto";
import { buildProvisioning, generateTotpSecret } from "@/lib/auth/mfa/totp";
import {
  guardMfaRequest,
  mfaError,
  mfaJson,
  readBody,
  safeRoute,
  tooMany,
  userAgentOf,
} from "@/lib/auth/mfa/http";
import { restartResponse, verifyOrConflict } from "@/lib/auth/mfa/flow";
import {
  activateTwoFactor,
  loadMfaUser,
  totpAad,
} from "@/lib/auth/mfa/account";
import { logAuthEvent } from "@/lib/utils/logger";

/**
 * Mandatory enrollment during sign-in, after the mailbox was proven:
 *  - `email`: 2FA is enabled with email codes right away (the mailbox was just
 *    verified), recovery codes are returned once, challenge → verified.
 *  - `totp`: a new secret is generated and kept encrypted on the challenge;
 *    the QR/manual key is returned for setup. 2FA is only enabled once a code
 *    from the app is confirmed (/enroll/confirm).
 */
export const POST = safeRoute("mfa_enroll_choose", async (req: NextRequest) => {
  const blocked = guardMfaRequest(req);
  if (blocked) return blocked;

  const body = await readBody(req, methodSchema);
  if (!body) return mfaError(400, "Choose a valid method.");

  const ch = await loadChallenge(
    readChallengeCookie(req, "login"),
    "login",
    userAgentOf(req),
  );
  if (!ch) return restartResponse("login");
  if (!ch.needsEnrollment || !ch.mailboxVerified)
    return mfaError(409, "Verify your email first.");

  const limit = await hit("sensitivePerUser", String(ch.userId));
  if (!limit.ok) return tooMany(limit.retryAfterSec);

  const user = await loadMfaUser(ch.userId);
  if (!user || !user.isActive || user.role !== "admin")
    return restartResponse("login");
  if (user.twoFactor?.enabled)
    return restartResponse(
      "login",
      "Two-factor is already set up. Please sign in again.",
    );

  if (body.method === "email") {
    {
      const conflict = await verifyOrConflict(ch._id, "login", {
        enrollMethod: "email",
      });
      if (conflict) return conflict;
    }
    const { recoveryCodes } = await activateTwoFactor(
      String(user._id),
      "email",
      { forceNewRecoveryCodes: true },
    );
    logAuthEvent("mfa_enabled", String(user._id), user.email, {
      method: "email",
      via: "login_enrollment",
    });
    return mfaJson({ success: true, step: "complete", recoveryCodes });
  }

  const secret = generateTotpSecret();
  const stored = await updatePending(ch._id, {
    enrollMethod: "totp",
    pendingTotpSecretEnc: encryptSecret(secret, totpAad(user._id)),
  });
  if (!stored) return restartResponse("login");
  const provisioning = await buildProvisioning(secret, user.email);
  return mfaJson({ success: true, step: "totp-setup", ...provisioning });
});
