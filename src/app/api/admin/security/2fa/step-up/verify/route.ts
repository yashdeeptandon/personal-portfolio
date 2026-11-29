import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { codeSchema } from "@/lib/validation/mfa";
import { mfaError, mfaJson, readBody } from "@/lib/auth/mfa/http";
import {
  restartResponse,
  verifyFailureResponse,
  verifyOrConflict,
} from "@/lib/auth/mfa/flow";
import { decryptUserTotpSecret, loadMfaUser } from "@/lib/auth/mfa/account";
import {
  loadOwnChallenge,
  settingsPreamble,
} from "@/lib/auth/mfa/settingsFlow";
import { verifyFactor, type FactorType } from "@/lib/auth/mfa/verify";
import { hit } from "@/lib/auth/mfa/rateLimits";
import { logAuthEvent } from "@/lib/utils/logger";

/** Step-up part 2: the current second factor (or a recovery code). */
export const POST = withAdminAuth(async (req: NextRequest) => {
  const pre = await settingsPreamble(req, { limit: false });
  if ("response" in pre) return pre.response;

  const body = await readBody(req, codeSchema);
  if (!body) return mfaError(400, "Enter a valid code.");

  const limit = await hit("verifyPerUser", pre.userId);
  if (!limit.ok)
    return mfaError(
      429,
      "Too many attempts. Please wait and try again.",
      {},
      limit.retryAfterSec,
    );

  const ch = await loadOwnChallenge(req, "stepup", pre.userId);
  if (!ch) return restartResponse("stepup");

  const user = await loadMfaUser(pre.userId);
  const method = user?.twoFactor?.enabled ? user.twoFactor.method : null;
  if (!user || !method || method !== ch.method)
    return restartResponse("stepup");

  const allowed: FactorType[] =
    method === "email" ? ["otp", "recovery"] : ["totp", "recovery"];
  if (!allowed.includes(body.type))
    return mfaError(400, "That kind of code isn't valid here.");

  let totp;
  if (body.type === "totp") {
    const secret = decryptUserTotpSecret(user);
    if (!secret) return restartResponse("stepup");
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
  if (!outcome.ok) return verifyFailureResponse(outcome, "stepup");
  {
    const conflict = await verifyOrConflict(ch._id, "stepup");
    if (conflict) return conflict;
  }

  logAuthEvent("mfa_stepup_verified", pre.userId, user.email, {
    factor: body.type,
  });
  return mfaJson({ success: true, step: "complete" });
});
