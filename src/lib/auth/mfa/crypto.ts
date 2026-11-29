import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

/**
 * Cryptographic helpers for two-factor authentication.
 *
 * Everything here is built from node:crypto primitives — nothing is
 * hand-rolled. A single master key (`MFA_ENCRYPTION_KEY`, 32 random bytes,
 * base64) lives only in the environment, never in the database; two
 * independent subkeys are derived from it with HKDF:
 *   - `enc`: AES-256-GCM for TOTP secrets at rest
 *   - `mac`: HMAC-SHA256 for one-time codes and recovery codes
 * so a database dump alone is useless: secrets can't be decrypted and keyed
 * code hashes can't be brute-forced offline.
 */

export class MfaConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MfaConfigError";
  }
}

const KEY_VERSION = "v1";

interface DerivedKeys {
  enc: Buffer;
  mac: Buffer;
}

let cached: { raw: string; keys: DerivedKeys } | null = null;

function getKeys(): DerivedKeys {
  const raw = process.env.MFA_ENCRYPTION_KEY?.trim();
  if (!raw) throw new MfaConfigError("MFA_ENCRYPTION_KEY is not set");
  if (cached && cached.raw === raw) return cached.keys;

  const master = Buffer.from(raw, "base64");
  if (master.length !== 32) {
    throw new MfaConfigError("MFA_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  }
  const derive = (info: string) =>
    Buffer.from(hkdfSync("sha256", master, Buffer.alloc(0), `portfolio-mfa-${KEY_VERSION}-${info}`, 32));
  const keys = { enc: derive("enc"), mac: derive("mac") };
  cached = { raw, keys };
  return keys;
}

/** Throws MfaConfigError when the key is missing or malformed. */
export function assertMfaConfigured(): void {
  getKeys();
}

export function isMfaConfigured(): boolean {
  try {
    getKeys();
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Encryption at rest (AES-256-GCM)
// ---------------------------------------------------------------------------

/**
 * Encrypts `plaintext`. `context` (e.g. the user id) is bound as additional
 * authenticated data, so a ciphertext copied onto another user won't decrypt.
 * Output: `v1:<iv>:<tag>:<ciphertext>` (base64url parts).
 */
export function encryptSecret(plaintext: string, context: string): string {
  const { enc } = getKeys();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", enc, iv);
  cipher.setAAD(Buffer.from(context, "utf8"));
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [KEY_VERSION, iv.toString("base64url"), tag.toString("base64url"), ct.toString("base64url")].join(":");
}

/** Decrypts a value from `encryptSecret`. Throws on tampering or wrong context. */
export function decryptSecret(payload: string, context: string): string {
  const { enc } = getKeys();
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== KEY_VERSION) throw new Error("Unsupported ciphertext format");
  const [, ivB64, tagB64, ctB64] = parts;
  const decipher = createDecipheriv("aes-256-gcm", enc, Buffer.from(ivB64, "base64url"));
  decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, "base64url")), decipher.final()]).toString("utf8");
}

// ---------------------------------------------------------------------------
// Keyed hashes
// ---------------------------------------------------------------------------

/** HMAC-SHA256 under the MFA mac key, domain-separated by `scope`. Hex output. */
export function macHash(scope: string, value: string): string {
  const { mac } = getKeys();
  return createHmac("sha256", mac).update(scope).update("\u0000").update(value).digest("hex");
}

/** Constant-time comparison of two hex digests. */
export function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && ab.length > 0 && timingSafeEqual(ab, bb);
}

/** Plain SHA-256 (hex) — for high-entropy random tokens only. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// ---------------------------------------------------------------------------
// Random material
// ---------------------------------------------------------------------------

/** 6-digit numeric one-time code, uniformly distributed (CSPRNG). */
export function generateNumericOtp(digits = 6): string {
  return randomInt(0, 10 ** digits).toString().padStart(digits, "0");
}

/** 256-bit opaque token for the challenge cookie. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

// Crockford-style alphabet without look-alikes (no 0/O, 1/I/L, U).
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

/** `XXXXX-XXXXX` recovery code (~49 bits), drawn with an unbiased CSPRNG. */
export function generateRecoveryCode(): string {
  let out = "";
  for (let i = 0; i < 10; i++) out += RECOVERY_ALPHABET[randomInt(0, RECOVERY_ALPHABET.length)];
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

/** Canonical form used for hashing: uppercase, separators/whitespace removed. */
export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "");
}

export const RECOVERY_CODE_PATTERN = /^[A-Z0-9]{10}$/;
