import type { NextRequest, NextResponse } from "next/server";
import type { ChallengePurpose } from "@/models/AuthChallenge";

/**
 * Challenge cookies. Each purpose gets its own cookie so a settings step-up
 * can't be confused with a login challenge. Attributes:
 *  - HttpOnly: unreadable by page scripts (XSS can't exfiltrate it)
 *  - SameSite=Strict: never sent on cross-site requests (CSRF)
 *  - Secure + `__Host-` prefix in production: HTTPS only, no Domain, Path=/
 *  - Max-Age = challenge lifetime
 */

const isSecure = () =>
  process.env.NODE_ENV === "production" || (process.env.NEXTAUTH_URL ?? "").startsWith("https://");

export function challengeCookieName(purpose: ChallengePurpose): string {
  return `${isSecure() ? "__Host-" : ""}mfa_${purpose}`;
}

export function setChallengeCookie(
  res: NextResponse,
  purpose: ChallengePurpose,
  token: string,
  maxAgeMs: number
): void {
  res.cookies.set(challengeCookieName(purpose), token, {
    httpOnly: true,
    secure: isSecure(),
    sameSite: "strict",
    path: "/",
    maxAge: Math.max(1, Math.floor(maxAgeMs / 1000)),
  });
}

export function clearChallengeCookie(res: NextResponse, purpose: ChallengePurpose): void {
  res.cookies.set(challengeCookieName(purpose), "", {
    httpOnly: true,
    secure: isSecure(),
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export function readChallengeCookie(req: NextRequest, purpose: ChallengePurpose): string | null {
  const v = req.cookies.get(challengeCookieName(purpose))?.value;
  return v && v.length <= 128 ? v : null;
}

/** Parses a raw `Cookie` header (NextAuth `authorize()` only gets headers). */
export function readChallengeCookieFromHeader(
  cookieHeader: string | undefined | null,
  purpose: ChallengePurpose
): string | null {
  if (!cookieHeader) return null;
  const name = challengeCookieName(purpose);
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    const value = decodeURIComponent(part.slice(idx + 1).trim());
    return value && value.length <= 128 ? value : null;
  }
  return null;
}
