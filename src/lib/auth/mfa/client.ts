/**
 * Browser-side helpers for the 2FA endpoints. Holds no secrets: challenge
 * tokens live in HttpOnly cookies the page can't read; TOTP setup keys and
 * recovery codes only pass through component state for one-time display.
 */

export interface MfaApiResult<T = object> {
  ok: boolean;
  status: number;
  data: T & {
    success?: boolean;
    message?: string;
    restart?: boolean;
    attemptsRemaining?: number;
    retryAfterSec?: number;
    stepUpRequired?: boolean;
  };
}

export async function mfaPost<T = object>(url: string, body: unknown = {}): Promise<MfaApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { message: "Network error. Check your connection and try again." } as never };
  }
}

export function errorMessage(r: MfaApiResult<object>, fallback = "Something went wrong. Please try again."): string {
  const base = r.data?.message || fallback;
  if (typeof r.data?.attemptsRemaining === "number" && !r.data.restart && r.data.attemptsRemaining > 0 && r.status === 401) {
    return `${base} ${r.data.attemptsRemaining} attempt${r.data.attemptsRemaining === 1 ? "" : "s"} left.`;
  }
  return base;
}

/** Seconds until `iso` (≥0), or 0 when absent. */
export function secondsUntil(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 1000));
}

export function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
