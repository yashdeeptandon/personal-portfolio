/**
 * View / like tracking helpers: cookie-based dedupe, bot detection and
 * per-IP rate limiting. Counters are updated with `$inc` so concurrent
 * requests never lose increments.
 */

import { createHash } from "crypto";
import { RateLimiterMemory } from "rate-limiter-flexible";
import type { NextRequest } from "next/server";

export const VIEW_COOKIE = "bv";
export const LIKE_COOKIE = "bl";
const MAX_COOKIE_ENTRIES = 200;
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const viewLimiter = new RateLimiterMemory({ points: 60, duration: 60 });
export const likeLimiter = new RateLimiterMemory({ points: 20, duration: 60 });

const BOT_RE =
  /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pagespeed|pingdom|uptime|monitor|curl|wget|python-requests|httpclient|go-http-client/i;

export function isBot(userAgent: string | null): boolean {
  if (!userAgent) return true;
  return BOT_RE.test(userAgent);
}

/** Short, stable token per slug so the cookie stays small. */
export function slugToken(slug: string): string {
  return createHash("sha256").update(slug).digest("base64url").slice(0, 10);
}

export function parseTokens(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw.split(".").filter((t) => /^[A-Za-z0-9_-]{10}$/.test(t));
}

export function serializeTokens(tokens: string[]): string {
  return tokens.slice(-MAX_COOKIE_ENTRIES).join(".");
}

export function readTokens(request: NextRequest, name: string): string[] {
  return parseTokens(request.cookies.get(name)?.value);
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  };
}
