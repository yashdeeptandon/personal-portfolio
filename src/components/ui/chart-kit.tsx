"use client";

import { useCallback, useEffect, useState } from "react";
import { CHART } from "@/lib/chartTheme";

/**
 * Shared interaction layer for Recharts charts.
 *
 *   const s = useSeriesToggle();
 *   <Legend {...s.legendProps} />
 *   <Line dataKey="a" hide={s.isHidden("a")} strokeOpacity={s.opacity("a")} />
 *
 * Clicking a legend item toggles the series; hovering dims the others.
 */
export function useSeriesToggle() {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hovered, setHovered] = useState<string | null>(null);

  const keyOf = (entry: unknown): string => {
    const e = entry as { dataKey?: unknown; value?: unknown };
    return String(e?.dataKey ?? e?.value ?? "");
  };

  const toggle = useCallback((key: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const isHidden = (key: string) => hidden.has(key);
  const opacity = (key: string) => (hovered && hovered !== key ? 0.2 : 1);

  const legendProps = {
    onClick: (entry: unknown) => toggle(keyOf(entry)),
    onMouseEnter: (entry: unknown) => setHovered(keyOf(entry)),
    onMouseLeave: () => setHovered(null),
    wrapperStyle: {
      fontSize: 10,
      fontFamily: "var(--font-mono)",
      textTransform: "uppercase" as const,
      letterSpacing: "0.1em",
      color: CHART.TICK_FILL,
      cursor: "pointer",
      paddingTop: 12,
    },
    iconType: "plainline" as const,
    iconSize: 14,
    formatter: (value: unknown, entry: unknown) => {
      const key = keyOf(entry);
      const off = hidden.has(key);
      return (
        <span
          style={{
            color: off ? "var(--ink-mute)" : "var(--foreground)",
            textDecoration: off ? "line-through" : "none",
          }}
        >
          {String(value)}
        </span>
      );
    },
  };

  return { hidden, isHidden, opacity, toggle, legendProps, hovered };
}

/** Animation props for Recharts series, disabled under reduced motion. */
export function useChartAnimation() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return {
    isAnimationActive: !reduced,
    animationDuration: 700,
    animationEasing: "ease-out" as const,
  };
}

/** Empty state for charts with no data. */
export function ChartEmpty({ label = "No data recorded", height = 256 }: { label?: string; height?: number }) {
  return (
    <div
      className="flex items-center justify-center border border-dashed border-border micro-cap text-muted-foreground"
      style={{ height }}
    >
      {label}
    </div>
  );
}

/** Segmented hairline control — for period/granularity/source toggles. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "sm",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex max-w-full overflow-x-auto border border-border [scrollbar-width:none]">
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`shrink-0 micro-cap transition-colors duration-200 ${size === "md" ? "px-4 py-2" : "px-3 py-1.5"} ${
              i > 0 ? "border-l border-border" : ""
            } ${active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
