import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { methodSchema } from "@/lib/validation/mfa";
import { CHALLENGE_TTL_MS, createChallenge } from "@/lib/auth/mfa/challenge";
import {
  clearChallengeCookie,
  setChallengeCookie,
} from "@/lib/auth/mfa/cookies";
import { encryptSecret } from "@/lib/auth/mfa/crypto";
import { issueEmailOtp } from "@/lib/auth/mfa/emailOtp";
import { buildProvisioning, generateTotpSecret } from "@/lib/auth/mfa/totp";
import { mfaError, mfaJson, readBody, userAgentOf } from "@/lib/auth/mfa/http";
import { challengeView } from "@/lib/auth/mfa/flow";
import { loadMfaUser, maskEmail, totpAad } from "@/lib/auth/mfa/account";
import {
  consumeStepUp,
  settingsPreamble,
  stepUpRequired,
} from "@/lib/auth/mfa/settingsFlow";

/**
 * Start switching / reconfiguring the 2FA method (requires a fresh step-up).
 *  - totp: new secret generated, kept encrypted on an `enroll` challenge;
 *    QR + manual key returned once for setup. Nothing changes on the account
 *    until a code from the app is confirmed.
 *  - email: a code is sent to the registered address to confirm it.
 */
export const POST = withAdminAuth(async (req: NextRequest) => {
  const pre = await settingsPreamble(req);
  if ("response" in pre) return pre.response;

  const body = await readBody(req, methodSchema);
  if (!body) return mfaError(400, "Choose a valid method.");

  const user = await loadMfaUser(pre.userId);
  if (!user) return mfaError(401, "Unauthorized");
  if (
    body.method === "email" &&
    user.twoFactor?.enabled &&
    user.twoFactor.method === "email"
  ) {
    return mfaError(400, "Email codes are already your sign-in method.");
  }

  if (!(await consumeStepUp(req, pre.userId))) return stepUpRequired();

  if (body.method === "totp") {
    const secret = generateTotpSecret();
    const { token } = await createChallenge({
      userId: pre.userId,
      purpose: "enroll",
      method: "totp",
      enrollMethod: "totp",
      pendingTotpSecretEnc: encryptSecret(secret, totpAad(user._id)),
      userAgent: userAgentOf(req),
    });
    const provisioning = await buildProvisioning(secret, user.email);
    const res = mfaJson({
      success: true,
      step: "totp-setup",
      method: "totp",
      ...provisioning,
    });
    clearChallengeCookie(res, "stepup");
    setChallengeCookie(res, "enroll", token, CHALLENGE_TTL_MS.enroll);
    return res;
  }

  const { token, challenge } = await createChallenge({
    userId: pre.userId,
    purpose: "enroll",
    method: "email",
    enrollMethod: "email",
    userAgent: userAgentOf(req),
  });
  const sent = await issueEmailOtp(challenge, user.email, "enroll");
  const view = challengeView(challenge);
  const res = mfaJson({
    success: true,
    step: "email-verify",
    method: "email",
    maskedEmail: maskEmail(user.email),
    delivery: sent.ok ? "sent" : "failed",
    ...view,
    ...(sent.ok && {
      otpExpiresAt: sent.expiresAt.toISOString(),
      resendAvailableAt: sent.resendAvailableAt.toISOString(),
    }),
  });
  clearChallengeCookie(res, "stepup");
  setChallengeCookie(res, "enroll", token, CHALLENGE_TTL_MS.enroll);
  return res;
});
