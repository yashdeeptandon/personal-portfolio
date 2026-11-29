/**
 * Admin sign-in with mandatory 2FA, end to end through the real route
 * handlers and the real NextAuth `authorize()`:
 *   password → challenge cookie → second factor → verified → authorize() → session user.
 * Security properties: no session before 2FA, generic errors, single-use
 * OTP/TOTP/recovery codes, attempt caps, resend invalidation, races.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { authorize, Jar, lastCode, post, sentCodes, sendTwoFactorCodeMock, UA } from "./helpers/mfa";

vi.mock("@/services/email/service", async (orig) => {
  const actual = await orig<typeof import("@/services/email/service")>();
  const { sendTwoFactorCodeMock } = await import("./helpers/mfa");
  return { ...actual, sendTwoFactorCode: sendTwoFactorCodeMock };
});

import User from "@/models/User";
import AuthChallenge from "@/models/AuthChallenge";
import { POST as login } from "@/app/api/auth/mfa/login/route";
import { POST as verify } from "@/app/api/auth/mfa/verify/route";
import { POST as resend } from "@/app/api/auth/mfa/resend/route";
import { POST as enroll } from "@/app/api/auth/mfa/enroll/route";
import { POST as enrollConfirm } from "@/app/api/auth/mfa/enroll/confirm/route";
import { resetAllLimits } from "@/lib/auth/mfa/rateLimits";
import { invalidateUserAuthState } from "@/lib/auth/userAuthState";
import { encryptSecret } from "@/lib/auth/mfa/crypto";
import { generateTotp, generateTotpSecret, TOTP_PERIOD } from "@/lib/auth/mfa/totp";
import { totpAad } from "@/lib/auth/mfa/account";
import { newRecoveryCodeSet } from "@/lib/auth/mfa/recovery";
import { logger } from "@/lib/utils/logger";

const EMAIL = "owner@example.com";
const PASSWORD = "Correct-horse-1";

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(() => {
  sentCodes.length = 0;
  sendTwoFactorCodeMock.mockClear();
});
afterEach(async () => {
  vi.restoreAllMocks();
  resetAllLimits();
  invalidateUserAuthState();
  await clearTestDb();
});

async function createAdmin(twoFactor?: Record<string, unknown>) {
  const u = await User.create({ email: EMAIL, password: PASSWORD, name: "Owner", role: "admin", isActive: true });
  if (twoFactor) await User.updateOne({ _id: u._id }, { $set: { twoFactor } });
  return u;
}

async function adminWithEmail2fa() {
  const u = await createAdmin();
  const { codes, stored } = newRecoveryCodeSet(String(u._id));
  await User.updateOne(
    { _id: u._id },
    { $set: { twoFactor: { enabled: true, method: "email", recoveryCodes: stored, enabledAt: new Date() } } }
  );
  return { user: u, recoveryCodes: codes };
}

async function adminWithTotp() {
  const u = await createAdmin();
  const secret = generateTotpSecret();
  const { codes, stored } = newRecoveryCodeSet(String(u._id));
  await User.updateOne(
    { _id: u._id },
    {
      $set: {
        twoFactor: {
          enabled: true,
          method: "totp",
          totpSecretEnc: encryptSecret(secret, totpAad(u._id)),
          totpLastStep: null,
          recoveryCodes: stored,
          enabledAt: new Date(),
        },
      },
    }
  );
  return { user: u, secret, recoveryCodes: codes };
}

const doLogin = (jar: Jar, email = EMAIL, password = PASSWORD) =>
  post(login, "/api/auth/mfa/login", { email, password }, jar);

describe("password step", () => {
  it("never issues a session on password alone", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    const r = await doLogin(jar);
    expect(r.status).toBe(200);
    expect(r.body.step).toBe("verify");
    expect(jar.cookies.mfa_login).toBeTruthy();
    // Challenge cookie exists, but it can't be redeemed yet.
    expect(await authorize(jar)).toBeNull();
    // And the response contains nothing token-like for the session.
    expect(JSON.stringify(r.body)).not.toMatch(/session|jwt/i);
  });

  it("returns the same generic 401 for wrong password, unknown email, inactive and non-admin", async () => {
    await adminWithEmail2fa();
    await User.create({ email: "user@example.com", password: PASSWORD, name: "U", role: "user" });
    await User.create({ email: "off@example.com", password: PASSWORD, name: "O", role: "admin", isActive: false });
    const cases = [
      [EMAIL, "wrong-password"],
      ["nobody@example.com", PASSWORD],
      ["user@example.com", PASSWORD],
      ["off@example.com", PASSWORD],
    ] as const;
    const bodies = [];
    for (const [e, p] of cases) {
      const jar = new Jar();
      const r = await doLogin(jar, e, p);
      expect(r.status).toBe(401);
      expect(jar.cookies.mfa_login).toBeUndefined();
      bodies.push(r.body);
    }
    expect(new Set(bodies.map((b) => JSON.stringify(b))).size).toBe(1);
    expect(sentCodes).toHaveLength(0);
  });

  it("rate-limits repeated password attempts server-side", async () => {
    await adminWithEmail2fa();
    const statuses = [];
    for (let i = 0; i < 7; i++) statuses.push((await doLogin(new Jar(), EMAIL, "nope")).status);
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(5).every((s) => s === 429)).toBe(true);
    // Even the right password is blocked while the bucket is locked.
    expect((await doLogin(new Jar())).status).toBe(429);
  });

  it("rejects cross-origin requests (CSRF)", async () => {
    await adminWithEmail2fa();
    const r = await post(login, "/api/auth/mfa/login", { email: EMAIL, password: PASSWORD }, new Jar(), {
      origin: "https://evil.example",
      "sec-fetch-site": "cross-site",
    });
    expect(r.status).toBe(403);
  });

  it("fails closed when the encryption key is missing", async () => {
    await adminWithEmail2fa();
    const key = process.env.MFA_ENCRYPTION_KEY;
    process.env.MFA_ENCRYPTION_KEY = "";
    try {
      expect((await doLogin(new Jar())).status).toBe(503);
    } finally {
      process.env.MFA_ENCRYPTION_KEY = key;
    }
  });
});

describe("email OTP login", () => {
  it("completes: OTP → verified → authorize returns the admin once", async () => {
    const { user } = await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    expect(sentCodes).toHaveLength(1);
    expect(sentCodes[0].to).toBe(EMAIL);

    const v = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: lastCode() }, jar);
    expect(v.status).toBe(200);
    expect(v.body.step).toBe("complete");

    const session = await authorize(jar);
    expect(session).toMatchObject({ id: String(user._id), role: "admin", mfa: true, sessionVersion: 0 });
    // Single use: the same verified challenge can't mint a second session.
    expect(await authorize(jar)).toBeNull();
  });

  it("stores only a hash of the OTP", async () => {
    await adminWithEmail2fa();
    await doLogin(new Jar());
    const ch = await AuthChallenge.findOne().lean();
    expect(ch!.otpHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(ch)).not.toContain(lastCode()!);
  });

  it("rejects a wrong code and reports attempts left", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    const wrong = lastCode() === "000000" ? "111111" : "000000";
    const v = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: wrong }, jar);
    expect(v.status).toBe(401);
    expect(v.body.attemptsRemaining).toBe(4);
    expect(await authorize(jar)).toBeNull();
  });

  it("rejects an expired OTP", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    await AuthChallenge.updateMany({}, { $set: { otpExpiresAt: new Date(Date.now() - 1000) } });
    const v = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: lastCode() }, jar);
    expect(v.status).toBe(401);
    expect(v.body.message).toMatch(/expired/i);
  });

  it("rejects an expired challenge", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    await AuthChallenge.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const v = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: lastCode() }, jar);
    expect(v.status).toBe(401);
    expect(v.body.restart).toBe(true);
  });

  it("an OTP can't be reused after a successful login", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    const code = lastCode();
    await post(verify, "/api/auth/mfa/verify", { type: "otp", code }, jar);
    const again = await post(verify, "/api/auth/mfa/verify", { type: "otp", code }, jar);
    expect(again.status).toBe(401);
  });

  it("resend invalidates the previous code and enforces a cooldown", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    const first = lastCode();

    const tooSoon = await post(resend, "/api/auth/mfa/resend", {}, jar);
    expect(tooSoon.status).toBe(429);

    await AuthChallenge.updateMany({}, { $set: { otpSentAt: new Date(Date.now() - 61_000) } });
    const r = await post(resend, "/api/auth/mfa/resend", {}, jar);
    expect(r.status).toBe(200);
    const second = lastCode();

    if (first !== second) {
      const old = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: first }, jar);
      expect(old.status).toBe(401);
    }
    const ok = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: second }, jar);
    expect(ok.status).toBe(200);
  });

  it("caps resends per challenge", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      await AuthChallenge.updateMany({}, { $set: { otpSentAt: new Date(Date.now() - 61_000) } });
      statuses.push((await post(resend, "/api/auth/mfa/resend", {}, jar)).status);
    }
    expect(statuses.filter((s) => s === 200)).toHaveLength(4); // 1 initial + 4 resends = 5 max
    expect(statuses.at(-1)).toBe(429);
  });

  it("locks the challenge after 5 failed attempts, even with the right code after", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    const right = lastCode()!;
    const wrong = right === "000000" ? "111111" : "000000";
    let last;
    for (let i = 0; i < 5; i++) last = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: wrong }, jar);
    expect(last!.body.restart).toBe(true);
    expect((await AuthChallenge.findOne().lean())!.status).toBe("locked");
    const after = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: right }, new Jar());
    expect(after.status).toBe(401);
    expect(await authorize(jar)).toBeNull();
  });

  it("concurrent verification of the same code succeeds at most once", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    const code = lastCode();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => post(verify, "/api/auth/mfa/verify", { type: "otp", code }, jar))
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const sessions = await Promise.all([authorize(jar), authorize(jar), authorize(jar)]);
    expect(sessions.filter(Boolean)).toHaveLength(1);
  });

  it("a new login invalidates the previous challenge", async () => {
    await adminWithEmail2fa();
    const jarA = new Jar();
    await doLogin(jarA);
    const codeA = lastCode();
    await doLogin(new Jar());
    const v = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: codeA }, jarA);
    expect(v.status).toBe(401);
  });

  it("the challenge is bound to the browser that created it", async () => {
    await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    const v = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: lastCode() }, jar, {
      "user-agent": "curl/8 (stolen cookie)",
    });
    expect(v.status).toBe(401);
    await post(verify, "/api/auth/mfa/verify", { type: "otp", code: lastCode() }, jar);
    expect(await authorize(jar, "curl/8")).toBeNull();
  });
});

describe("authenticator (TOTP) login", () => {
  it("completes with a valid code and sends no email", async () => {
    const { user, secret } = await adminWithTotp();
    const jar = new Jar();
    const r = await doLogin(jar);
    expect(r.body).toMatchObject({ step: "verify", method: "totp" });
    expect(sentCodes).toHaveLength(0);
    const v = await post(verify, "/api/auth/mfa/verify", { type: "totp", code: generateTotp(secret) }, jar);
    expect(v.status).toBe(200);
    expect(await authorize(jar)).toMatchObject({ id: String(user._id), mfa: true });
  });

  it("rejects replay of a TOTP code that was already accepted", async () => {
    const { secret } = await adminWithTotp();
    const code = generateTotp(secret);
    const jar1 = new Jar();
    await doLogin(jar1);
    expect((await post(verify, "/api/auth/mfa/verify", { type: "totp", code }, jar1)).status).toBe(200);

    const jar2 = new Jar();
    await doLogin(jar2);
    expect((await post(verify, "/api/auth/mfa/verify", { type: "totp", code }, jar2)).status).toBe(401);
  });

  it("rejects stale codes and the wrong factor type", async () => {
    const { secret } = await adminWithTotp();
    const jar = new Jar();
    await doLogin(jar);
    const stale = generateTotp(secret, Date.now() - 5 * TOTP_PERIOD * 1000);
    expect((await post(verify, "/api/auth/mfa/verify", { type: "totp", code: stale }, jar)).status).toBe(401);
    expect((await post(verify, "/api/auth/mfa/verify", { type: "otp", code: "123456" }, jar)).status).toBe(400);
  });

  it("never stores the TOTP secret in plaintext", async () => {
    const { secret } = await adminWithTotp();
    const raw = await User.collection.findOne({ email: EMAIL });
    expect(JSON.stringify(raw)).not.toContain(secret);
  });
});

describe("recovery codes at login", () => {
  it("work once, then are rejected", async () => {
    const { recoveryCodes } = await adminWithTotp();
    const code = recoveryCodes[0];
    const jar = new Jar();
    await doLogin(jar);
    const v = await post(verify, "/api/auth/mfa/verify", { type: "recovery", code: code.toLowerCase() }, jar);
    expect(v.status).toBe(200);
    expect(v.body.usedRecoveryCode).toBe(true);
    expect(await authorize(jar)).toBeTruthy();

    const jar2 = new Jar();
    await doLogin(jar2);
    expect((await post(verify, "/api/auth/mfa/verify", { type: "recovery", code }, jar2)).status).toBe(401);
  });

  it("concurrent use of one recovery code succeeds once", async () => {
    const { recoveryCodes } = await adminWithEmail2fa();
    const jars = [new Jar(), new Jar(), new Jar()];
    // Separate challenges for each (sequential logins invalidate earlier ones,
    // so use one challenge and fire in parallel).
    await doLogin(jars[0]);
    const results = await Promise.all(
      jars.map(() => post(verify, "/api/auth/mfa/verify", { type: "recovery", code: recoveryCodes[1] }, jars[0]))
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  });
});

describe("mandatory enrollment at first sign-in", () => {
  it("requires mailbox proof, then email method → recovery codes → session", async () => {
    const user = await createAdmin();
    const jar = new Jar();
    const r = await doLogin(jar);
    expect(r.body).toMatchObject({ step: "enroll", method: "email" });
    expect(sentCodes[0].purpose).toBe("enroll");

    // Can't skip the mailbox proof.
    expect((await post(enroll, "/api/auth/mfa/enroll", { method: "email" }, jar)).status).toBe(409);
    // Recovery codes don't exist yet; can't be used to skip.
    expect((await post(verify, "/api/auth/mfa/verify", { type: "recovery", code: "ABCDE-FGHJK" }, jar)).status).toBe(400);

    const v = await post(verify, "/api/auth/mfa/verify", { type: "otp", code: lastCode() }, jar);
    expect(v.body.step).toBe("choose-method");
    expect(await authorize(jar)).toBeNull();

    const e = await post(enroll, "/api/auth/mfa/enroll", { method: "email" }, jar);
    expect(e.status).toBe(200);
    expect(e.body.recoveryCodes).toHaveLength(10);

    const fresh = await User.findById(user._id).lean<any>();
    expect(fresh!.twoFactor).toMatchObject({ enabled: true, method: "email" });
    expect(await authorize(jar)).toMatchObject({ id: String(user._id), mfa: true });
  });

  it("authenticator enrollment only activates after a valid app code", async () => {
    const user = await createAdmin();
    const jar = new Jar();
    await doLogin(jar);
    await post(verify, "/api/auth/mfa/verify", { type: "otp", code: lastCode() }, jar);
    const setup = await post(enroll, "/api/auth/mfa/enroll", { method: "totp" }, jar);
    expect(setup.body.step).toBe("totp-setup");
    const secret = setup.body.manualKey.replace(/\s/g, "");

    // Not active yet.
    expect((await User.findById(user._id).lean<any>())!.twoFactor?.enabled).toBe(false);
    expect(await authorize(jar)).toBeNull();

    expect((await post(enrollConfirm, "/api/auth/mfa/enroll/confirm", { code: "000000" }, jar)).status).toBe(401);
    const ok = await post(enrollConfirm, "/api/auth/mfa/enroll/confirm", { code: generateTotp(secret) }, jar);
    expect(ok.status).toBe(200);
    expect(ok.body.recoveryCodes).toHaveLength(10);

    const raw = await User.collection.findOne({ _id: user._id });
    expect(raw!.twoFactor.method).toBe("totp");
    expect(raw!.twoFactor.totpSecretEnc).toMatch(/^v1:/);
    expect(JSON.stringify(raw)).not.toContain(secret);
    expect(await authorize(jar)).toBeTruthy();
  });
});

describe("authorize() hardening", () => {
  it("ignores email/password credentials entirely", async () => {
    await adminWithEmail2fa();
    expect(await authorize(new Jar())).toBeNull();
  });

  it("rejects pending, locked, expired and step-up challenges", async () => {
    const { user } = await adminWithEmail2fa();
    const jar = new Jar();
    await doLogin(jar);
    expect(await authorize(jar)).toBeNull(); // pending

    await AuthChallenge.updateMany({}, { $set: { status: "verified", expiresAt: new Date(Date.now() - 1) } });
    expect(await authorize(jar)).toBeNull(); // expired

    await AuthChallenge.updateMany({}, { $set: { status: "verified", purpose: "stepup", expiresAt: new Date(Date.now() + 60_000) } });
    expect(await authorize(jar)).toBeNull(); // wrong purpose

    await AuthChallenge.updateMany({}, { $set: { purpose: "login" } });
    await User.updateOne({ _id: user._id }, { $set: { isActive: false } });
    expect(await authorize(jar)).toBeNull(); // deactivated in between
  });
});

describe("logging hygiene", () => {
  it("never logs codes, secrets or recovery codes", async () => {
    const calls: unknown[] = [];
    const capture = (...args: unknown[]) => void calls.push(args);
    for (const lvl of ["info", "warn", "error", "debug"] as const) vi.spyOn(logger, lvl).mockImplementation(capture as never);
    const origChild = logger.child.bind(logger);
    vi.spyOn(logger, "child").mockImplementation((b, o) => {
      const c = origChild(b, o);
      for (const lvl of ["info", "warn", "error", "debug"] as const) vi.spyOn(c, lvl).mockImplementation(capture as never);
      return c;
    });

    const { secret, recoveryCodes } = await adminWithTotp();
    const jar = new Jar();
    await doLogin(jar);
    await post(verify, "/api/auth/mfa/verify", { type: "totp", code: "000000" }, jar);
    const good = generateTotp(secret);
    await post(verify, "/api/auth/mfa/verify", { type: "totp", code: good }, jar);
    await authorize(jar);
    const jar2 = new Jar();
    await doLogin(jar2);
    await post(verify, "/api/auth/mfa/verify", { type: "recovery", code: recoveryCodes[2] }, jar2);

    const dump = JSON.stringify(calls);
    expect(calls.length).toBeGreaterThan(0);
    for (const s of [secret, good, recoveryCodes[2], PASSWORD, jar.cookies.mfa_login ?? "zzzz-none"]) {
      expect(dump).not.toContain(s);
    }
  });
});

void UA;
