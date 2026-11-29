/**
 * 2FA management from the admin settings: step-up re-authentication, method
 * switching, recovery-code regeneration, disabling, and the session effects
 * (other sessions revoked, current one reissued once).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JWT } from "next-auth/jwt";
import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { getServerSessionMock, ADMIN_SESSION } from "./helpers/auth";
import { authorize, Jar, lastCode, post, sentCodes, sendTwoFactorCodeMock } from "./helpers/mfa";
import { makeRequest } from "./helpers/request";

vi.mock("@/services/email/service", async (orig) => {
  const actual = await orig<typeof import("@/services/email/service")>();
  const { sendTwoFactorCodeMock } = await import("./helpers/mfa");
  return { ...actual, sendTwoFactorCode: sendTwoFactorCodeMock };
});

import User from "@/models/User";
import { GET as status } from "@/app/api/admin/security/2fa/route";
import { POST as stepUp } from "@/app/api/admin/security/2fa/step-up/route";
import { POST as stepUpVerify } from "@/app/api/admin/security/2fa/step-up/verify/route";
import { POST as enroll } from "@/app/api/admin/security/2fa/enroll/route";
import { POST as enrollVerify } from "@/app/api/admin/security/2fa/enroll/verify/route";
import { POST as regenerate } from "@/app/api/admin/security/2fa/recovery-codes/route";
import { POST as disable } from "@/app/api/admin/security/2fa/disable/route";
import { GET as dashboard } from "@/app/api/admin/dashboard/route";
import { authOptions } from "@/lib/auth/config";
import { resetAllLimits } from "@/lib/auth/mfa/rateLimits";
import { invalidateUserAuthState } from "@/lib/auth/userAuthState";
import { encryptSecret } from "@/lib/auth/mfa/crypto";
import { generateTotp, generateTotpSecret } from "@/lib/auth/mfa/totp";
import { totpAad } from "@/lib/auth/mfa/account";
import { newRecoveryCodeSet } from "@/lib/auth/mfa/recovery";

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
  delete process.env.ALLOW_ADMIN_2FA_DISABLE;
  await clearTestDb();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jwt = (params: Record<string, unknown>) => authOptions.callbacks!.jwt!(params as any) as Promise<JWT>;
const nowSec = () => Math.floor(Date.now() / 1000);

async function setup(method: "email" | "totp" = "email") {
  const u = await User.create({ email: "owner@example.com", password: PASSWORD, name: "Owner", role: "admin" });
  const { codes, stored } = newRecoveryCodeSet(String(u._id));
  const secret = generateTotpSecret();
  await User.updateOne(
    { _id: u._id },
    {
      $set: {
        twoFactor: {
          enabled: true,
          method,
          totpSecretEnc: method === "totp" ? encryptSecret(secret, totpAad(u._id)) : null,
          recoveryCodes: stored,
          enabledAt: new Date(),
        },
      },
    }
  );
  getServerSessionMock.mockResolvedValue({
    ...ADMIN_SESSION,
    user: { ...ADMIN_SESSION.user, id: String(u._id), email: "owner@example.com" },
  });
  return { user: u, secret, recoveryCodes: codes };
}

/** Full step-up with the current email factor. */
async function stepUpEmail(jar: Jar) {
  const s = await post(stepUp, "/api/admin/security/2fa/step-up", { password: PASSWORD }, jar);
  expect(s.status).toBe(200);
  const v = await post(stepUpVerify, "/api/admin/security/2fa/step-up/verify", { type: "otp", code: lastCode() }, jar);
  expect(v.status).toBe(200);
}

const tokenFor = (userId: unknown, sv = 0): JWT =>
  ({ sub: String(userId), role: "admin", isActive: true, sv, mfa: true, authTime: nowSec() - 60, iat: nowSec() - 60 }) as JWT;

describe("status endpoint", () => {
  it("never exposes secrets or codes", async () => {
    const { secret, recoveryCodes } = await setup("totp");
    const res = await status(makeRequest("/api/admin/security/2fa"));
    const body = await res.json();
    expect(body.data).toMatchObject({ enabled: true, method: "totp", recoveryCodesRemaining: 10 });
    const dump = JSON.stringify(body);
    expect(dump).not.toContain(secret);
    expect(dump).not.toMatch(/totpSecretEnc|recoveryCodes"|hash/);
    for (const c of recoveryCodes) expect(dump).not.toContain(c);
  });

  it("requires an MFA-verified admin session", async () => {
    await setup();
    getServerSessionMock.mockResolvedValue({ ...ADMIN_SESSION, user: { ...ADMIN_SESSION.user, mfa: false } });
    expect((await status(makeRequest("/api/admin/security/2fa"))).status).toBe(401);
    getServerSessionMock.mockResolvedValue(null);
    expect((await status(makeRequest("/api/admin/security/2fa"))).status).toBe(401);
  });
});

describe("step-up re-authentication", () => {
  it("rejects a wrong password and doesn't send a code", async () => {
    await setup();
    const r = await post(stepUp, "/api/admin/security/2fa/step-up", { password: "nope" }, new Jar());
    expect(r.status).toBe(401);
    expect(sentCodes).toHaveLength(0);
  });

  it("sensitive actions are refused without a verified step-up", async () => {
    await setup();
    const jar = new Jar();
    expect((await post(enroll, "/api/admin/security/2fa/enroll", { method: "totp" }, jar)).body.stepUpRequired).toBe(true);
    expect((await post(regenerate, "/api/admin/security/2fa/recovery-codes", {}, jar)).status).toBe(403);
    // Password alone (pending step-up) isn't enough either.
    await post(stepUp, "/api/admin/security/2fa/step-up", { password: PASSWORD }, jar);
    expect((await post(regenerate, "/api/admin/security/2fa/recovery-codes", {}, jar)).status).toBe(403);
  });

  it("a step-up authorizes exactly one action", async () => {
    await setup();
    const jar = new Jar();
    await stepUpEmail(jar);
    expect((await post(regenerate, "/api/admin/security/2fa/recovery-codes", {}, jar)).status).toBe(200);
    expect((await post(regenerate, "/api/admin/security/2fa/recovery-codes", {}, jar)).status).toBe(403);
  });

  it("a step-up can't be redeemed as a login session", async () => {
    await setup();
    const jar = new Jar();
    await stepUpEmail(jar);
    jar.cookies.mfa_login = jar.cookies.mfa_stepup;
    expect(await authorize(jar)).toBeNull();
  });

  it("step-up is rejected cross-origin", async () => {
    await setup();
    const r = await post(stepUp, "/api/admin/security/2fa/step-up", { password: PASSWORD }, new Jar(), {
      origin: "https://evil.example",
    });
    expect(r.status).toBe(403);
  });
});

describe("switching to an authenticator app", () => {
  it("activates only after a valid code, revokes other sessions, reissues this one once", async () => {
    const { user } = await setup("email");
    const otherDevice = tokenFor(user._id, 0);
    expect((await jwt({ token: otherDevice })).role).toBe("admin");

    const jar = new Jar();
    await stepUpEmail(jar);
    const e = await post(enroll, "/api/admin/security/2fa/enroll", { method: "totp" }, jar);
    expect(e.status).toBe(200);
    const secret = e.body.manualKey.replace(/\s/g, "");
    expect((await User.findById(user._id).lean<any>()).twoFactor.method).toBe("email");

    expect((await post(enrollVerify, "/api/admin/security/2fa/enroll/verify", { code: "000000" }, jar)).status).toBe(401);
    const v = await post(enrollVerify, "/api/admin/security/2fa/enroll/verify", { code: generateTotp(secret) }, jar);
    expect(v.status).toBe(200);
    expect(v.body.reissue).toBe(true);
    expect(v.body.recoveryCodes).toBeNull(); // existing codes kept

    const fresh = await User.findById(user._id).lean<any>();
    expect(fresh.twoFactor.method).toBe("totp");
    expect(fresh.sessionVersion).toBe(1);

    // Other devices are signed out.
    await expect(jwt({ token: otherDevice })).rejects.toThrow(/security_change/);
    // This browser gets exactly one fresh session at the new version.
    const reissued = await authorize(jar);
    expect(reissued).toMatchObject({ id: String(user._id), sessionVersion: 1, mfa: true });
    expect(await authorize(jar)).toBeNull();
  });
});

describe("recovery codes", () => {
  it("regeneration invalidates every old code; new codes shown only once", async () => {
    const { recoveryCodes } = await setup();
    const jar = new Jar();
    await stepUpEmail(jar);
    const r = await post(regenerate, "/api/admin/security/2fa/recovery-codes", {}, jar);
    expect(r.body.recoveryCodes).toHaveLength(10);
    for (const c of r.body.recoveryCodes) expect(recoveryCodes).not.toContain(c);

    // Old code no longer works for step-up.
    await post(stepUp, "/api/admin/security/2fa/step-up", { password: PASSWORD }, jar);
    const old = await post(stepUpVerify, "/api/admin/security/2fa/step-up/verify", { type: "recovery", code: recoveryCodes[0] }, jar);
    expect(old.status).toBe(401);
    const fresh = await post(stepUpVerify, "/api/admin/security/2fa/step-up/verify", { type: "recovery", code: r.body.recoveryCodes[0] }, jar);
    expect(fresh.status).toBe(200);

    // The status endpoint never returns them again.
    const s = await (await status(makeRequest("/api/admin/security/2fa"))).json();
    expect(s.data.recoveryCodesRemaining).toBe(9);
    for (const c of r.body.recoveryCodes) expect(JSON.stringify(s)).not.toContain(c);
  });
});

describe("disabling", () => {
  it("is refused while 2FA is mandatory, even with step-up", async () => {
    const { user } = await setup();
    const jar = new Jar();
    await stepUpEmail(jar);
    expect((await post(disable, "/api/admin/security/2fa/disable", {}, jar)).status).toBe(403);
    expect((await User.findById(user._id).lean<any>()).twoFactor.enabled).toBe(true);
  });

  it("when allowed, needs step-up and revokes all sessions", async () => {
    process.env.ALLOW_ADMIN_2FA_DISABLE = "true";
    const { user } = await setup();
    const token = tokenFor(user._id, 0);
    expect((await post(disable, "/api/admin/security/2fa/disable", {}, new Jar())).status).toBe(403);
    const jar = new Jar();
    await stepUpEmail(jar);
    expect((await post(disable, "/api/admin/security/2fa/disable", {}, jar)).status).toBe(200);
    const fresh = await User.findById(user._id).lean<any>();
    expect(fresh.twoFactor.enabled).toBe(false);
    await expect(jwt({ token })).rejects.toThrow(/security_change/);
  });
});

describe("admin API enforcement", () => {
  it("admin APIs reject a session without the MFA claim", async () => {
    getServerSessionMock.mockResolvedValue({ ...ADMIN_SESSION, user: { ...ADMIN_SESSION.user, mfa: undefined } });
    expect((await dashboard(makeRequest("/api/admin/dashboard"))).status).toBe(401);
  });

  it("jwt callback revokes tokens without mfa, without sv, or past the absolute lifetime", async () => {
    const { user } = await setup();
    await expect(jwt({ token: { ...tokenFor(user._id), mfa: undefined } })).rejects.toThrow();
    await expect(jwt({ token: { ...tokenFor(user._id), sv: undefined } })).rejects.toThrow(/security_change/);
    await expect(jwt({ token: { ...tokenFor(user._id), authTime: nowSec() - 25 * 3600 } })).rejects.toThrow(/expired/);
    expect((await jwt({ token: tokenFor(user._id) })).role).toBe("admin");
  });

  it("sign-in stamps sv, mfa and authTime into the token", async () => {
    const t = await jwt({ token: { sub: "x" }, user: { id: "x", role: "admin", isActive: true, sessionVersion: 3, mfa: true } });
    expect(t).toMatchObject({ sv: 3, mfa: true });
    expect(Math.abs((t.authTime as number) - nowSec())).toBeLessThan(5);
  });

  it("session lifetime is 1 day", () => {
    expect(authOptions.session?.maxAge).toBe(86400);
    expect(authOptions.jwt?.maxAge).toBe(86400);
  });

  it("admin mutations reject cross-site requests", async () => {
    await setup();
    const { POST: refresh } = await import("@/app/api/admin/tech-performance/refresh/route");
    const req = makeRequest("/api/admin/tech-performance/refresh", {
      method: "POST",
      body: {},
      headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    });
    expect((await refresh(req)).status).toBe(403);
  });
});
