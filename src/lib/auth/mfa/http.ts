import { NextRequest, NextResponse } from "next/server";
import Joi from "joi";
import { logError, logSecurityEvent } from "@/lib/utils/logger";
import { getClientIP } from "@/lib/utils/response";
import { isMfaConfigured } from "./crypto";
import { isSameOriginRequest } from "./origin";

/** JSON response with `Cache-Control: no-store` (auth responses must never be cached). */
export function mfaJson(body: Record<string, unknown>, status = 200, retryAfterSec?: number): NextResponse {
  const res = NextResponse.json(body, { status });
  res.headers.set("Cache-Control", "no-store");
  if (retryAfterSec) res.headers.set("Retry-After", String(retryAfterSec));
  return res;
}

export const mfaError = (status: number, message: string, extra: Record<string, unknown> = {}, retryAfterSec?: number) =>
  mfaJson({ success: false, message, ...extra }, status, retryAfterSec);

export const tooMany = (retryAfterSec: number) =>
  mfaError(429, "Too many attempts. Please wait and try again.", { retryAfterSec }, retryAfterSec);

/**
 * Common preconditions for every 2FA route: same-origin (CSRF) and the
 * encryption key configured (fail closed — no key, no 2FA, no login).
 */
export function guardMfaRequest(req: NextRequest): NextResponse | null {
  if (!isSameOriginRequest(req, "strict")) {
    logSecurityEvent("mfa_cross_origin_blocked", "high", {
      path: new URL(req.url).pathname,
      ip: getClientIP(req),
    });
    return mfaError(403, "Forbidden");
  }
  if (!isMfaConfigured()) {
    logError(new Error("MFA_ENCRYPTION_KEY missing or invalid"), { context: "mfa_guard" });
    return mfaError(503, "Two-factor authentication is not configured on the server.");
  }
  return null;
}

/** Parses + validates a JSON body. Returns null on malformed/invalid input. */
export async function readBody<T>(req: NextRequest, schema: Joi.ObjectSchema<T>): Promise<T | null> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return null;
  }
  const { value, error } = schema.validate(raw, { abortEarly: true, stripUnknown: true, convert: true });
  return error ? null : (value as T);
}

/** Wraps a route so unexpected errors return a generic 500 without internals. */
export function safeRoute(
  name: string,
  handler: (req: NextRequest) => Promise<NextResponse>
): (req: NextRequest) => Promise<NextResponse> {
  return async (req) => {
    try {
      return await handler(req);
    } catch (error) {
      logError(error, { context: name });
      return mfaError(500, "Something went wrong. Please try again.");
    }
  };
}

export const userAgentOf = (req: Request) => req.headers.get("user-agent");
