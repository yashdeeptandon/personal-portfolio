"use client";

import { Check, Info, Loader2, X } from "lucide-react";
import type { ReactNode } from "react";

export type StatusKind = "success" | "error" | "info" | "loading";

/**
 * Monochrome status block. Meaning is carried by icon, label and border
 * style — never colour:
 *   success → solid 1px border + ✓
 *   error   → inverted (solid fill) + ✕
 *   info    → hairline border + i
 *   loading → dashed border + spinner
 */
const STYLES: Record<StatusKind, { box: string; label: string; Icon: typeof Check }> = {
  success: { box: "border-foreground text-foreground", label: "Success", Icon: Check },
  error: { box: "border-foreground bg-foreground text-background", label: "Error", Icon: X },
  info: { box: "border-border text-foreground", label: "Notice", Icon: Info },
  loading: { box: "border-dashed border-border text-muted-foreground", label: "Working", Icon: Loader2 },
};

export default function StatusMessage({
  kind,
  children,
  title,
  className = "",
}: {
  kind: StatusKind;
  children?: ReactNode;
  title?: string;
  className?: string;
}) {
  const s = STYLES[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      aria-live={kind === "error" ? "assertive" : "polite"}
      className={`flex items-start gap-3 border px-4 py-3 ${s.box} ${className}`}
    >
      <s.Icon className={`mt-0.5 size-4 shrink-0 ${kind === "loading" ? "animate-spin" : ""}`} aria-hidden />
      <div className="min-w-0">
        <p className="micro-cap">{title ?? s.label}</p>
        {children && <div className="mt-1 text-sm">{children}</div>}
      </div>
    </div>
  );
}

/** Small "live" indicator: hollow square with a soft pulse. */
export function LiveDot({ label = "Live", active = true }: { label?: string; active?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 micro-cap text-muted-foreground">
      <span
        aria-hidden
        className={`block size-2 border border-foreground ${active ? "bg-foreground animate-pulse-square" : ""}`}
      />
      {label}
    </span>
  );
}
