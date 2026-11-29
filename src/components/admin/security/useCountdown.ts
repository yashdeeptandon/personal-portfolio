"use client";

import { useEffect, useState } from "react";
import { secondsUntil } from "@/lib/auth/mfa/client";

/** Re-renders every second; returns seconds left until `iso`. */
export function useCountdown(iso: string | null | undefined): number {
  const [left, setLeft] = useState(() => secondsUntil(iso));
  useEffect(() => {
    setLeft(secondsUntil(iso));
    if (!iso) return;
    const t = setInterval(() => setLeft(secondsUntil(iso)), 1000);
    return () => clearInterval(t);
  }, [iso]);
  return left;
}
