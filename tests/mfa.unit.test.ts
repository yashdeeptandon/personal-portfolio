/**
 * Unit tests for the 2FA primitives: OTP/recovery generation, keyed hashing,
 * AES-GCM secret encryption, TOTP verification window and replay guard.
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  assertMfaConfigured,
  decryptSecret,
  encryptSecret,
  generateNumericOtp,
  generateOpaqueToken,
  generateRecoveryCode,
  isMfaConfigured,
  macHash,
  MfaConfigError,
  normalizeRecoveryCode,
  safeEqualHex,
} from "@/lib/auth/mfa/crypto";
import { buildProvisioning, generateTotp, generateTotpSecret, TOTP_PERIOD, verifyTotp } from "@/lib/auth/mfa/totp";
import { newRecoveryCodeSet, recoveryHash, RECOVERY_CODE_COUNT } from "@/lib/auth/mfa/recovery";
import { emailOtpMatches } from "@/lib/auth/mfa/emailOtp";
import { isSameOriginRequest } from "@/lib/auth/mfa/origin";
import { readChallengeCookieFromHeader } from "@/lib/auth/mfa/cookies";
import type { IAuthChallenge } from "@/models/AuthChallenge";
import { Types } from "mongoose";

const ORIGINAL_KEY = process.env.MFA_ENCRYPTION_KEY;
afterEach(() => {
  process.env.MFA_ENCRYPTION_KEY = ORIGINAL_KEY;
});

describe("random material", () => {
  it("OTPs are 6 digits, zero-padded, and vary", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const otp = generateNumericOtp();
      expect(otp).toMatch(/^\d{6}$/);
      seen.add(otp);
    }
    expect(seen.size).toBeGreaterThan(490);
  });

  it("opaque tokens are 256-bit base64url", () => {
    const t = generateOpaqueToken();
    expect(Buffer.from(t, "base64url")).toHaveLength(32);
    expect(generateOpaqueToken()).not.toBe(t);
  });

  it("recovery codes are XXXXX-XXXXX with no look-alike characters", () => {
    for (let i = 0; i < 200; i++) {
      const c = generateRecoveryCode();
      expect(c).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
      expect(c).not.toMatch(/[01ILOU]/);
    }
  });

  it("normalizes recovery-code input", () => {
    expect(normalizeRecoveryCode(" abcde-fghjk ")).toBe("ABCDEFGHJK");
    expect(normalizeRecoveryCode("ABCDE FGHJK")).toBe("ABCDEFGHJK");
  });
});

describe("keyed hashing", () => {
  it("is deterministic per scope and differs across scopes", () => {
    expect(macHash("a", "x")).toBe(macHash("a", "x"));
    expect(macHash("a", "x")).not.toBe(macHash("b", "x"));
  });

  it("depends on the server key (a DB leak alone can't reproduce hashes)", () => {
    const h1 = macHash("otp", "123456");
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    expect(macHash("otp", "123456")).not.toBe(h1);
  });

  it("safeEqualHex compares in constant time and rejects length mismatch", () => {
    const h = macHash("s", "v");
    expect(safeEqualHex(h, h)).toBe(true);
    expect(safeEqualHex(h, macHash("s", "w"))).toBe(false);
    expect(safeEqualHex(h, h.slice(0, 10))).toBe(false);
    expect(safeEqualHex("", "")).toBe(false);
  });

  it("recovery hashes are bound to the user", () => {
    expect(recoveryHash("u1", "ABCDE-FGHJK")).not.toBe(recoveryHash("u2", "ABCDE-FGHJK"));
    expect(recoveryHash("u1", "abcde fghjk")).toBe(recoveryHash("u1", "ABCDE-FGHJK"));
  });
});

describe("secret encryption (AES-256-GCM)", () => {
  it("round-trips and never contains the plaintext", () => {
    const secret = generateTotpSecret();
    const enc = encryptSecret(secret, "totp:u1");
    expect(enc.startsWith("v1:")).toBe(true);
    expect(enc).not.toContain(secret);
    expect(decryptSecret(enc, "totp:u1")).toBe(secret);
  });

  it("uses a fresh IV each time", () => {
    expect(encryptSecret("same", "c")).not.toBe(encryptSecret("same", "c"));
  });

  it("rejects tampered ciphertext", () => {
    const enc = encryptSecret("JBSWY3DPEHPK3PXP", "c");
    const parts = enc.split(":");
    const ct = Buffer.from(parts[3], "base64url");
    ct[0] ^= 1;
    parts[3] = ct.toString("base64url");
    expect(() => decryptSecret(parts.join(":"), "c")).toThrow();
  });

  it("rejects a ciphertext moved to another user (AAD)", () => {
    const enc = encryptSecret("JBSWY3DPEHPK3PXP", "totp:u1");
    expect(() => decryptSecret(enc, "totp:u2")).toThrow();
  });

  it("rejects decryption under a different key", () => {
    const enc = encryptSecret("JBSWY3DPEHPK3PXP", "c");
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");
    expect(() => decryptSecret(enc, "c")).toThrow();
  });

  it("fails closed without a valid key", () => {
    process.env.MFA_ENCRYPTION_KEY = "";
    expect(isMfaConfigured()).toBe(false);
    expect(() => assertMfaConfigured()).toThrow(MfaConfigError);
    process.env.MFA_ENCRYPTION_KEY = Buffer.alloc(16).toString("base64");
    expect(() => encryptSecret("x", "c")).toThrow(MfaConfigError);
  });
});

describe("TOTP (RFC 6238)", () => {
  const secret = generateTotpSecret();
  const t0 = 1_800_000_000_000;

  it("generates a 160-bit base32 secret", () => {
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
  });

  it("accepts the current code and returns its step", () => {
    const step = verifyTotp(secret, generateTotp(secret, t0), { timestamp: t0 });
    expect(step).toBe(Math.floor(t0 / 1000 / TOTP_PERIOD));
  });

  it("tolerates ±1 step of clock skew", () => {
    const prev = generateTotp(secret, t0 - TOTP_PERIOD * 1000);
    const next = generateTotp(secret, t0 + TOTP_PERIOD * 1000);
    expect(verifyTotp(secret, prev, { timestamp: t0 })).not.toBeNull();
    expect(verifyTotp(secret, next, { timestamp: t0 })).not.toBeNull();
  });

  it("rejects codes outside the window", () => {
    const old = generateTotp(secret, t0 - 3 * TOTP_PERIOD * 1000);
    expect(verifyTotp(secret, old, { timestamp: t0 })).toBeNull();
  });

  it("rejects replay of an already-accepted step", () => {
    const code = generateTotp(secret, t0);
    const step = verifyTotp(secret, code, { timestamp: t0 })!;
    expect(verifyTotp(secret, code, { timestamp: t0, afterStep: step })).toBeNull();
  });

  it("rejects malformed input and wrong secrets", () => {
    expect(verifyTotp(secret, "12345", { timestamp: t0 })).toBeNull();
    expect(verifyTotp(secret, "abcdef", { timestamp: t0 })).toBeNull();
    expect(verifyTotp(generateTotpSecret(), generateTotp(secret, t0), { timestamp: t0 })).toBeNull();
  });

  it("builds a standard otpauth URI and local QR", async () => {
    const p = await buildProvisioning(secret, "owner@example.com");
    expect(p.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
    expect(p.otpauthUri).toContain(`secret=${secret}`);
    expect(p.otpauthUri).toContain("period=30");
    expect(p.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(p.manualKey.replace(/\s/g, "")).toBe(secret);
  });
});

describe("recovery code set", () => {
  it("generates unique codes and stores only hashes", () => {
    const { codes, stored } = newRecoveryCodeSet("u1");
    expect(codes).toHaveLength(RECOVERY_CODE_COUNT);
    expect(new Set(codes).size).toBe(RECOVERY_CODE_COUNT);
    for (const s of stored) {
      expect(s.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(codes).not.toContain(s.hash);
    }
  });
});

describe("email OTP matching", () => {
  const id = new Types.ObjectId();
  const hashFor = (code: string) => macHash("email-otp", `${String(id)}:${code}`);
  const ch = (over: Partial<IAuthChallenge>) =>
    ({ _id: id, otpHash: hashFor("123456"), otpExpiresAt: new Date(Date.now() + 60_000), ...over }) as IAuthChallenge;

  it("accepts the right code", () => expect(emailOtpMatches(ch({}), "123456")).toBe("ok"));
  it("rejects a wrong code", () => expect(emailOtpMatches(ch({}), "654321")).toBe("invalid"));
  it("rejects an expired code", () =>
    expect(emailOtpMatches(ch({ otpExpiresAt: new Date(Date.now() - 1) }), "123456")).toBe("expired"));
  it("rejects once the hash was cleared (used / superseded)", () =>
    expect(emailOtpMatches(ch({ otpHash: null }), "123456")).toBe("invalid"));
  it("binds the code to its challenge", () => {
    const other = { ...ch({}), _id: new Types.ObjectId() } as IAuthChallenge;
    expect(emailOtpMatches(other, "123456")).toBe("invalid");
  });
});

describe("origin check (CSRF)", () => {
  const req = (h: Record<string, string>) => new Request("http://localhost:3000/x", { method: "POST", headers: h });
  it("accepts same-origin", () => {
    expect(isSameOriginRequest(req({ origin: "http://localhost:3000" }))).toBe(true);
    expect(isSameOriginRequest(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
  });
  it("rejects cross-site", () => {
    expect(isSameOriginRequest(req({ origin: "https://evil.example" }))).toBe(false);
    expect(isSameOriginRequest(req({ "sec-fetch-site": "cross-site", origin: "http://localhost:3000" }))).toBe(false);
    expect(isSameOriginRequest(req({ origin: "null" }))).toBe(false);
  });
  it("accepts an Origin matching the request's own Host (deployments where NEXTAUTH_URL differs)", () => {
    expect(isSameOriginRequest(req({ origin: "http://dev.local:3000", host: "dev.local:3000" }))).toBe(true);
    expect(isSameOriginRequest(req({ origin: "https://evil.example", host: "dev.local:3000" }))).toBe(false);
  });
  it("strict mode requires positive evidence; lenient allows header-less tools", () => {
    expect(isSameOriginRequest(req({}), "strict")).toBe(false);
    expect(isSameOriginRequest(req({}), "lenient")).toBe(true);
    expect(isSameOriginRequest(req({ origin: "https://evil.example" }), "lenient")).toBe(false);
  });
});

describe("cookie header parsing", () => {
  it("finds the challenge cookie", () => {
    expect(readChallengeCookieFromHeader("a=1; mfa_login=tok; b=2", "login")).toBe("tok");
    expect(readChallengeCookieFromHeader("mfa_loginx=tok", "login")).toBeNull();
    expect(readChallengeCookieFromHeader(undefined, "login")).toBeNull();
  });
});
