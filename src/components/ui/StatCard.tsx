"use client";

import CountUp from "./CountUp";

interface StatCardProps {
  label: string;
  value: number | null;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  icon?: React.ReactNode;
  /** Kept for API compatibility; colour accents are not rendered (monochrome). */
  accent?: string;
  sub?: string;
}

/** Telemetry readout: mono label, large tabular value, quiet sub-line. */
export default function StatCard({
  label,
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  icon,
  sub,
}: StatCardProps) {
  return (
    <div className="group relative flex flex-col gap-3 border border-border bg-background p-4 md:p-5 transition-colors duration-300 hover:border-foreground">
      <div className="flex items-center justify-between gap-2">
        <span className="micro-cap text-muted-foreground">{label}</span>
        {icon && (
          <span className="text-muted-foreground transition-colors group-hover:text-foreground [&_svg]:size-4">
            {icon}
          </span>
        )}
      </div>

      <div className="metric text-3xl md:text-4xl text-foreground">
        {value === null ? (
          <span className="text-ink-mute">—</span>
        ) : (
          <CountUp target={value} suffix={suffix} prefix={prefix} decimals={decimals} />
        )}
      </div>

      {sub && <p className="caption text-muted-foreground">{sub}</p>}
    </div>
  );
}
