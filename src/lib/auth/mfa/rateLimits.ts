import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
import { logSecurityEvent } from "@/lib/utils/logger";

/**
 * Server-side throttles for every authentication step. In-memory is enough:
 * the app runs as a single long-lived Node process (limits reset on restart,
 * which is acceptable — per-challenge attempt caps live in MongoDB).
 */

const m = (keyPrefix: string, points: number, durationSec: number, blockDurationSec = 0) =>
  new RateLimiterMemory({ keyPrefix, points, duration: durationSec, blockDuration: blockDurationSec });

export const limiters = {
  /** Password step, per IP + email. 5 tries / 15 min, then 15 min block. */
  loginPerAccount: m("mfa_login_acct", 5, 15 * 60, 15 * 60),
  /** Password step, per IP across all emails. */
  loginPerIp: m("mfa_login_ip", 20, 60 * 60),
  /** Code verification (OTP/TOTP/recovery), per user and per IP. */
  verifyPerUser: m("mfa_verify_user", 10, 15 * 60, 15 * 60),
  verifyPerIp: m("mfa_verify_ip", 30, 15 * 60),
  /** Email OTP sends per user (on top of per-challenge cooldown/cap). */
  sendPerUser: m("mfa_send_user", 10, 60 * 60),
  /** Sensitive settings operations (step-up, enroll, regenerate, disable). */
  sensitivePerUser: m("mfa_sensitive_user", 10, 60 * 60),
} as const;

export type LimiterName = keyof typeof limiters;

export interface LimitResult {
  ok: boolean;
  retryAfterSec: number;
}

/** Consumes one point; never throws. Logs when a limit trips. */
export async function hit(name: LimiterName, key: string): Promise<LimitResult> {
  try {
    await limiters[name].consume(key);
    return { ok: true, retryAfterSec: 0 };
  } catch (e) {
    const retryAfterSec = e instanceof RateLimiterRes ? Math.ceil(e.msBeforeNext / 1000) : 60;
    logSecurityEvent("auth_rate_limited", "medium", { limiter: name, retryAfterSec });
    return { ok: false, retryAfterSec };
  }
}

/** Gives a point back (e.g. after a successful login, reset the account bucket). */
export async function clear(name: LimiterName, key: string): Promise<void> {
  await limiters[name].delete(key).catch(() => {});
}

/** Test hook: RateLimiterMemory has no bulk clear, so swap in fresh instances. */
export function resetAllLimits(): void {
  for (const k of Object.keys(limiters) as LimiterName[]) {
    const l = limiters[k];
    (limiters as Record<string, RateLimiterMemory>)[k] = new RateLimiterMemory({
      keyPrefix: l.keyPrefix,
      points: l.points,
      duration: l.duration,
      blockDuration: l.blockDuration,
    });
  }
}
