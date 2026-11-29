"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { RevealText } from "@/components/ui/Section";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import type { Crumb } from "@/lib/breadcrumbs";

export interface TabDef<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  /** Optional count shown after the label. */
  count?: number;
}

/**
 * Underline micro-cap tab row. Shared by /vitals and /dev-metrics.
 * WAI-ARIA tabs pattern: roving tabindex, ←/→/Home/End move focus + select.
 */
export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
  idPrefix,
  ariaLabel,
  layoutId,
}: {
  tabs: TabDef<T>[];
  active: T;
  onChange: (t: T) => void;
  idPrefix: string;
  ariaLabel: string;
  layoutId: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === active);
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div className="relative mb-6 border-b border-border">
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
        className="-mb-px flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((t, i) => {
          const selected = t.id === active;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={`micro-cap relative flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-3 transition-colors duration-200 focus-visible:outline-offset-[-2px] ${
                selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="tabular-nums text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
              <Icon aria-hidden className="size-3.5" />
              {t.label}
              {t.count !== undefined && t.count > 0 && (
                <span className="tabular-nums text-muted-foreground">[{t.count}]</span>
              )}
              {selected && (
                <motion.span
                  layoutId={layoutId}
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-px bg-foreground"
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Tab panel wrapper bound to the active tab. */
export function TabPanel({
  idPrefix,
  active,
  children,
}: {
  idPrefix: string;
  active: string;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel`}
      aria-labelledby={`${idPrefix}-tab-${active}`}
      tabIndex={0}
      className="focus-visible:outline-offset-4"
    >
      {children}
    </div>
  );
}

/** Page header: mono eyebrow, uppercase display title, caption, right slot. */
export function PageHeader({
  code,
  eyebrow,
  title,
  subtitle,
  aside,
  crumbs,
}: {
  code: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  aside?: ReactNode;
  /** Location trail + smart back above the eyebrow. */
  crumbs?: Crumb[];
}) {
  return (
    <header className="mb-10 md:mb-14">
      {crumbs && <Breadcrumbs crumbs={crumbs} className="mb-8" />}
      <div className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
        <span className="text-foreground">{code}</span>
        <motion.span
          aria-hidden
          className="h-px w-10 origin-left bg-foreground"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        <span>{eyebrow}</span>
      </div>
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <RevealText as="h1" className="display-xl text-foreground">
            {title}
          </RevealText>
        </div>
        {aside && <div className="flex shrink-0 flex-wrap items-center gap-4">{aside}</div>}
      </div>
      <p className="mt-4 max-w-2xl caption text-muted-foreground">{subtitle}</p>
    </header>
  );
}
