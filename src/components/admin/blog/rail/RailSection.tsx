"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export default function RailSection({
  title,
  hint,
  defaultOpen = true,
  children,
}: {
  title: string;
  hint?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border border-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface"
      >
        <span className="display-sm text-foreground">{title}</span>
        <span className="flex items-center gap-3">
          {hint && <span className="micro-cap text-muted-foreground">{hint}</span>}
          <ChevronDown aria-hidden className={`size-4 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && <div className="space-y-5 border-t border-border p-4">{children}</div>}
    </section>
  );
}

export function Field({ label, htmlFor, counter, hint, children }: { label: string; htmlFor?: string; counter?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="micro-cap text-muted-foreground">
          {label}
        </label>
        {counter && <span className="micro-cap text-ink-mute tabular-nums">{counter}</span>}
      </div>
      {children}
      {hint && <p className="caption text-ink-mute">{hint}</p>}
    </div>
  );
}

export const inputCls =
  "h-10 w-full border border-input bg-transparent px-3 text-sm text-foreground placeholder:text-ink-mute transition-colors focus:border-foreground focus:outline-none disabled:opacity-50";
export const textareaCls =
  "min-h-20 w-full border border-input bg-transparent px-3 py-2 text-sm leading-relaxed text-foreground placeholder:text-ink-mute transition-colors focus:border-foreground focus:outline-none";
