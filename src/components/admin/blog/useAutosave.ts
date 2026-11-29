"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/blog/admin-api";

export type AutosaveStatus = "idle" | "dirty" | "saving" | "saved" | "offline" | "error" | "conflict";

export interface AutosaveOptions<P extends object> {
  delay?: number;
  save: (patch: P, opts: { keepalive: boolean }) => Promise<void>;
  onConflict?: () => void;
}

export interface Autosave<P extends object> {
  status: AutosaveStatus;
  lastSavedAt: number | null;
  error: string | null;
  /** Merge a partial change into the pending patch and (re)start the timer. */
  queue: (patch: P) => void;
  /** Save immediately. Resolves true when nothing is left unsaved. */
  flush: (opts?: { keepalive?: boolean }) => Promise<boolean>;
  hasPending: boolean;
  retry: () => void;
}

const MAX_BACKOFF = 30_000;

/**
 * Debounced autosave with offline retry, optimistic-concurrency awareness and
 * tab-close protection. The caller decides what "save" means (PATCH with a
 * version token) — this hook only sequences it.
 */
export function useAutosave<P extends object>({ delay = 1500, save, onConflict }: AutosaveOptions<P>): Autosave<P> {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasPending, setHasPending] = useState(false);

  const pending = useRef<P | null>(null);
  const inflight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backoff = useRef(2000);
  const saveRef = useRef(save);
  const conflictRef = useRef(onConflict);
  saveRef.current = save;
  conflictRef.current = onConflict;

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const flush = useCallback(
    async (opts: { keepalive?: boolean } = {}): Promise<boolean> => {
      clearTimer();
      if (inflight.current) {
        await inflight.current;
      }
      if (!pending.current) return true;

      const patch = pending.current;
      pending.current = null;
      setHasPending(false);
      setStatus("saving");

      const run = (async () => {
        try {
          await saveRef.current(patch, { keepalive: Boolean(opts.keepalive) });
          backoff.current = 2000;
          setError(null);
          setLastSavedAt(Date.now());
          setStatus(pending.current ? "dirty" : "saved");
          return !pending.current;
        } catch (e) {
          // Put the failed patch back underneath anything queued since.
          pending.current = { ...patch, ...(pending.current ?? {}) };
          setHasPending(true);
          const err = e as ApiError | Error;
          const offline = typeof navigator !== "undefined" && !navigator.onLine;
          const network = err instanceof TypeError || (err instanceof ApiError && err.status === 0);
          if (err instanceof ApiError && err.status === 409) {
            setStatus("conflict");
            setError(err.message);
            conflictRef.current?.();
            return false;
          }
          if (offline || network) {
            setStatus("offline");
            setError(null);
          } else {
            setStatus("error");
            setError(err.message || "Save failed");
          }
          // Retry with backoff (unless the tab is going away).
          if (!opts.keepalive) {
            timer.current = setTimeout(() => void flush(), backoff.current);
            backoff.current = Math.min(MAX_BACKOFF, backoff.current * 2);
          }
          return false;
        } finally {
          inflight.current = null;
        }
      })();
      inflight.current = run;
      return run;
    },
    []
  );

  const queue = useCallback(
    (patch: P) => {
      pending.current = { ...(pending.current ?? {}), ...patch } as P;
      setHasPending(true);
      setStatus((s) => (s === "conflict" ? s : "dirty"));
      clearTimer();
      timer.current = setTimeout(() => void flush(), delay);
    },
    [delay, flush]
  );

  const retry = useCallback(() => {
    backoff.current = 2000;
    void flush();
  }, [flush]);

  // Flush when the tab hides / unloads; warn when something is unsaved.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && pending.current) void flush({ keepalive: true });
    };
    const onPageHide = () => {
      if (pending.current) void flush({ keepalive: true });
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pending.current || inflight.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const onOnline = () => {
      if (pending.current) retry();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("online", onOnline);
      clearTimer();
    };
  }, [flush, retry]);

  return { status, lastSavedAt, error, queue, flush, hasPending, retry };
}
