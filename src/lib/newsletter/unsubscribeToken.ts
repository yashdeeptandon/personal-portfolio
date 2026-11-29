import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, per-subscriber link tokens for the newsletter.
 *
 * Only links the server issued can change a subscriber's state; knowing an
 * email address or ObjectId is not enough. Each token is bound to a purpose
 * (so an unsubscribe token can't be replayed as a confirmation token):
 *
 *   unsubscribe:  `<subscriberId>.<mac>`            (no expiry: footer links must keep working)
 *   confirm:      `<subscriberId>.<expiresAt>.<mac>` (expiresAt = unix seconds)
 *
 * MAC = HMAC-SHA256(secret, "newsletter-<purpose>:<payload>"), base64url.
 */

type Purpose = "unsubscribe" | "confirm";

const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;
const EXPIRY_RE = /^\d{1,12}$/;

/** Confirmation links are valid for 7 days. */
export const CONFIRM_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

function secret(): string {
  const s = process.env.UNSUBSCRIBE_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("UNSUBSCRIBE_SECRET or NEXTAUTH_SECRET must be set");
  return s;
}

function mac(purpose: Purpose, payload: string): string {
  return createHmac("sha256", secret()).update(`newsletter-${purpose}:${payload}`).digest("base64url");
}

function macMatches(purpose: Purpose, payload: string, given: string): boolean {
  const expected = Buffer.from(mac(purpose, payload));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function createUnsubscribeToken(subscriberId: string): string {
  return `${subscriberId}.${mac("unsubscribe", subscriberId)}`;
}

/** Returns the subscriber id when the token is authentic, otherwise null. */
export function verifyUnsubscribeToken(token: unknown): string | null {
  if (typeof token !== "string" || token.length > 200) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [id, given] = parts;
  if (!OBJECT_ID_RE.test(id)) return null;
  return macMatches("unsubscribe", id, given) ? id : null;
}

export function createConfirmToken(subscriberId: string, now = Date.now()): string {
  const exp = String(Math.floor(now / 1000) + CONFIRM_TOKEN_TTL_SECONDS);
  const payload = `${subscriberId}.${exp}`;
  return `${payload}.${mac("confirm", payload)}`;
}

/** Returns the subscriber id when the token is authentic and unexpired, otherwise null. */
export function verifyConfirmToken(token: unknown, now = Date.now()): string | null {
  if (typeof token !== "string" || token.length > 220) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, given] = parts;
  if (!OBJECT_ID_RE.test(id) || !EXPIRY_RE.test(exp)) return null;
  if (!macMatches("confirm", `${id}.${exp}`, given)) return null;
  return Number(exp) * 1000 > now ? id : null;
}
