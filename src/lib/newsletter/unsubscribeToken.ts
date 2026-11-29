import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, per-subscriber unsubscribe tokens.
 *
 * A token is `<subscriberId>.<hmac>` where the HMAC (SHA-256, base64url) is
 * keyed by a server secret, so only links the server issued can change a
 * subscriber's state. Knowing someone's email address or ObjectId is not
 * enough.
 */

const SEPARATOR = ".";
const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

function secret(): string {
  const s = process.env.UNSUBSCRIBE_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("UNSUBSCRIBE_SECRET or NEXTAUTH_SECRET must be set");
  return s;
}

function sign(subscriberId: string): string {
  return createHmac("sha256", secret())
    .update(`newsletter-unsubscribe:${subscriberId}`)
    .digest("base64url");
}

export function createUnsubscribeToken(subscriberId: string): string {
  return `${subscriberId}${SEPARATOR}${sign(subscriberId)}`;
}

/** Returns the subscriber id when the token is authentic, otherwise null. */
export function verifyUnsubscribeToken(token: unknown): string | null {
  if (typeof token !== "string" || token.length > 200) return null;
  const idx = token.indexOf(SEPARATOR);
  if (idx <= 0) return null;
  const id = token.slice(0, idx);
  const mac = token.slice(idx + 1);
  if (!OBJECT_ID_RE.test(id)) return null;

  const expected = Buffer.from(sign(id));
  const given = Buffer.from(mac);
  if (expected.length !== given.length) return null;
  return timingSafeEqual(expected, given) ? id : null;
}
