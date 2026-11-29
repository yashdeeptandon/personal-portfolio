import { Secret, TOTP } from "otpauth";
import QRCode from "qrcode";

/**
 * RFC 6238 TOTP via `otpauth`. Parameters are the de-facto interoperable
 * set (SHA-1, 6 digits, 30 s) — every mainstream authenticator app
 * (Google/Microsoft Authenticator, Authy, 1Password, …) supports them, and
 * several silently ignore anything else.
 */

export const TOTP_PERIOD = 30;
export const TOTP_DIGITS = 6;
/** ±1 step (~30 s) of clock skew. Wider windows weaken brute-force resistance. */
export const TOTP_WINDOW = 1;

export function getIssuer(): string {
  return (process.env.MFA_ISSUER || "Yashdeep Tandon Portfolio").trim();
}

function build(secretBase32: string, label = "admin"): TOTP {
  return new TOTP({
    issuer: getIssuer(),
    label,
    algorithm: "SHA1",
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD,
    secret: Secret.fromBase32(secretBase32),
  });
}

/** New 160-bit secret (the RFC 4226 recommended length), base32. */
export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

export interface TotpProvisioning {
  otpauthUri: string;
  qrDataUrl: string;
  /** Secret grouped in fours for manual entry. */
  manualKey: string;
}

export async function buildProvisioning(secretBase32: string, accountLabel: string): Promise<TotpProvisioning> {
  const otpauthUri = build(secretBase32, accountLabel).toString();
  // Rendered locally — the secret never goes to a third-party QR service.
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, { errorCorrectionLevel: "M", margin: 1, width: 240 });
  return { otpauthUri, qrDataUrl, manualKey: secretBase32.replace(/(.{4})/g, "$1 ").trim() };
}

export const TOTP_CODE_PATTERN = /^\d{6}$/;

/**
 * Validates `token` and returns the matched time-step counter, or null.
 * `afterStep` rejects any step at or before the last accepted one, so a code
 * can't be replayed within its validity window. Callers must still persist
 * the returned step atomically (see `consumeTotpStep`).
 */
export function verifyTotp(
  secretBase32: string,
  token: string,
  opts: { afterStep?: number | null; timestamp?: number } = {}
): number | null {
  if (!TOTP_CODE_PATTERN.test(token)) return null;
  const totp = build(secretBase32);
  const timestamp = opts.timestamp ?? Date.now();
  const delta = totp.validate({
    token,
    timestamp,
    window: TOTP_WINDOW,
    afterCounter: opts.afterStep ?? undefined,
  });
  if (delta === null) return null;
  return totp.counter({ timestamp }) + delta;
}

/** Test helper: the code an authenticator would show at `timestamp`. */
export function generateTotp(secretBase32: string, timestamp = Date.now()): string {
  return build(secretBase32).generate({ timestamp });
}
