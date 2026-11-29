/**
 * The NextAuth `jwt` callback must re-read role/isActive from the database on
 * every session check (behind a short cache), so deactivation, demotion,
 * deletion or a password change revokes existing JWT sessions instead of
 * lasting until the 30-day token expires.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { JWT } from "next-auth/jwt";
import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import User from "@/models/User";
import { authOptions } from "@/lib/auth/config";
import { invalidateUserAuthState } from "@/lib/auth/userAuthState";

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(async () => {
  vi.restoreAllMocks();
  invalidateUserAuthState();
  await clearTestDb();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jwt = (params: Record<string, unknown>) => authOptions.callbacks!.jwt!(params as any) as Promise<JWT>;
const nowSec = () => Math.floor(Date.now() / 1000);

async function createAdmin() {
  return User.create({
    email: "owner@example.com",
    password: "Correct-horse-1",
    name: "Owner",
    role: "admin",
    isActive: true,
  });
}

/** A token as it would exist after sign-in, issued `ageSec` seconds ago. */
function tokenFor(user: { _id: unknown }, ageSec = 60): JWT {
  return {
    sub: String(user._id),
    name: "Owner",
    email: "owner@example.com",
    role: "admin",
    isActive: true,
    sv: 0,
    mfa: true,
    authTime: nowSec() - ageSec,
    iat: nowSec() - ageSec,
  } as JWT;
}

describe("jwt callback: DB-backed session claims", () => {
  it("copies role and isActive at sign-in", async () => {
    const token = await jwt({ token: { sub: "x" }, user: { id: "x", role: "admin", isActive: true } });
    expect(token.role).toBe("admin");
    expect(token.isActive).toBe(true);
  });

  it("keeps an active admin's session valid", async () => {
    const admin = await createAdmin();
    const token = await jwt({ token: tokenFor(admin) });
    expect(token.role).toBe("admin");
    expect(token.isActive).toBe(true);
  });

  it("picks up a demotion on the next check", async () => {
    const admin = await createAdmin();
    await User.updateOne({ _id: admin._id }, { $set: { role: "user" } });
    const token = await jwt({ token: tokenFor(admin) });
    expect(token.role).toBe("user");
  });

  it("revokes the session of a deactivated user", async () => {
    const admin = await createAdmin();
    await User.updateOne({ _id: admin._id }, { $set: { isActive: false } });
    await expect(jwt({ token: tokenFor(admin) })).rejects.toThrow(/account_inactive/);
  });

  it("revokes the session of a deleted user", async () => {
    const admin = await createAdmin();
    await User.deleteOne({ _id: admin._id });
    await expect(jwt({ token: tokenFor(admin) })).rejects.toThrow(/user_not_found/);
  });

  it("revokes sessions issued before a password change, but not new logins", async () => {
    const admin = await createAdmin();
    const oldToken = tokenFor(admin, 3600);

    const doc = await User.findById(admin._id).select("+password");
    doc!.password = "New-horse-battery-2";
    await doc!.save();

    await expect(jwt({ token: oldToken })).rejects.toThrow(/password_changed/);
    // A login right after the change (same second) must still work.
    invalidateUserAuthState();
    await expect(jwt({ token: tokenFor(admin, 0) })).resolves.toMatchObject({ role: "admin" });
  });

  it("does not set passwordChangedAt when the user is first created", async () => {
    const admin = await createAdmin();
    expect((await User.findById(admin._id).lean<{ passwordChangedAt: Date | null }>())?.passwordChangedAt).toBeNull();
  });

  it("ignores client-supplied session updates", async () => {
    const admin = await createAdmin();
    const token = await jwt({
      token: tokenFor(admin),
      trigger: "update",
      session: { email: "attacker@example.com", name: "Attacker", role: "admin" },
    });
    expect(token.email).toBe("owner@example.com");
    expect(token.name).toBe("Owner");
  });

  it("fails closed without signing out when the database is unavailable", async () => {
    const admin = await createAdmin();
    vi.spyOn(User, "findById").mockImplementation(() => {
      throw new Error("connection refused");
    });
    const token = await jwt({ token: tokenFor(admin) });
    expect(token.isActive).toBe(false);
  });

  it("caches the lookup briefly (one DB read per user per TTL)", async () => {
    const admin = await createAdmin();
    const spy = vi.spyOn(User, "findById");
    await jwt({ token: tokenFor(admin) });
    await jwt({ token: tokenFor(admin) });
    await jwt({ token: tokenFor(admin) });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("session callback exposes the refreshed claims", async () => {
    const admin = await createAdmin();
    await User.updateOne({ _id: admin._id }, { $set: { role: "user" } });
    const token = await jwt({ token: tokenFor(admin) });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const session = await authOptions.callbacks!.session!({ session: { user: {} }, token } as any);
    expect(session.user).toMatchObject({ id: String(admin._id), role: "user", isActive: true });
  });
});
