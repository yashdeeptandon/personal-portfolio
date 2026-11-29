import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/db/connection";
import User from "@/models/User";
import { getClientIP } from "@/lib/utils/response";
import { logAuthEvent } from "@/lib/utils/logger";
import { loginSchema } from "@/lib/validation/mfa";
import { createChallenge, CHALLENGE_TTL_MS } from "@/lib/auth/mfa/challenge";
import { issueEmailOtp } from "@/lib/auth/mfa/emailOtp";
import { setChallengeCookie } from "@/lib/auth/mfa/cookies";
import { clear, hit } from "@/lib/auth/mfa/rateLimits";
import {
  guardMfaRequest,
  mfaError,
  mfaJson,
  readBody,
  safeRoute,
  tooMany,
  userAgentOf,
} from "@/lib/auth/mfa/http";
import { challengeView, getDummyHash } from "@/lib/auth/mfa/flow";
import { maskEmail, type MfaUser } from "@/lib/auth/mfa/account";

/**
 * Step 1 of admin sign-in: email + password.
 *
 * Success does NOT create a session. It creates a short-lived login
 * challenge (HttpOnly cookie) that can only be redeemed through NextAuth
 * after the second factor is verified — or, for an account without 2FA yet,
 * after mandatory enrollment. Every failure returns the same generic 401.
 */

const GENERIC = "Invalid email or password.";

export const POST = safeRoute("mfa_login", async (req: NextRequest) => {
  const blocked = guardMfaRequest(req);
  if (blocked) return blocked;

  const body = await readBody(req, loginSchema);
  if (!body) return mfaError(400, "Enter a valid email and password.");

  const ip = getClientIP(req);
  const acctKey = `${ip}:${body.email}`;
  const [ipLimit, acctLimit] = await Promise.all([
    hit("loginPerIp", ip),
    hit("loginPerAccount", acctKey),
  ]);
  if (!ipLimit.ok || !acctLimit.ok) {
    logAuthEvent("login_failure", undefined, body.email, {
      reason: "rate_limited",
      ip,
    });
    return tooMany(Math.max(ipLimit.retryAfterSec, acctLimit.retryAfterSec));
  }

  await dbConnect();
  const user = await User.findOne({ email: body.email })
    .select("+password")
    .lean<MfaUser | null>();

  // Always run bcrypt — unknown accounts take as long as wrong passwords.
  const passwordOk = await bcrypt.compare(
    body.password,
    user?.password ?? (await getDummyHash()),
  );

  if (!user || !passwordOk || !user.isActive || user.role !== "admin") {
    logAuthEvent(
      "login_failure",
      user ? String(user._id) : undefined,
      body.email,
      {
        reason: !user
          ? "unknown_account"
          : !passwordOk
            ? "bad_password"
            : !user.isActive
              ? "inactive"
              : "not_admin",
        ip,
      },
    );
    return mfaError(401, GENERIC);
  }

  await clear("loginPerAccount", acctKey);

  const tf = user.twoFactor;
  const enrolled = !!tf?.enabled && !!tf.method;
  const method = enrolled ? tf!.method! : "email";
  const needsEnrollment = !enrolled;

  const { token, challenge } = await createChallenge({
    userId: user._id,
    purpose: "login",
    method,
    needsEnrollment,
    userAgent: userAgentOf(req),
    ip,
  });

  let delivery: "sent" | "failed" | "none" = "none";
  let view = challengeView(challenge);
  if (method === "email") {
    const sent = await issueEmailOtp(
      challenge,
      user.email,
      needsEnrollment ? "enroll" : "login",
    );
    delivery = sent.ok ? "sent" : "failed";
    if (sent.ok) {
      view = {
        ...view,
        otpExpiresAt: sent.expiresAt.toISOString(),
        resendAvailableAt: sent.resendAvailableAt.toISOString(),
      };
    }
  }

  logAuthEvent("login_password_verified", String(user._id), user.email, {
    ip,
    method,
    needsEnrollment,
  });

  const res = mfaJson({
    success: true,
    step: needsEnrollment ? "enroll" : "verify",
    method,
    maskedEmail: maskEmail(user.email),
    delivery,
    ...view,
  });
  setChallengeCookie(res, "login", token, CHALLENGE_TTL_MS.login);
  return res;
});
