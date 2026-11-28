"use client";

import ChartCard from "@/components/ui/ChartCard";
import ProgressBar from "@/components/ui/ProgressBar";
import DataSourceBadge from "./DataSourceBadge";
import type { DataSourceInfo, WakaTimeBreakdownEntry } from "@/types/techPerformance";

/** Top public packages detected in code I edited (WakaTime dependencies). */
export default function LibrariesInUse({
  dependencies,
  dataSource,
  index = "03",
  limit = 12,
}: {
  dependencies: WakaTimeBreakdownEntry[] | null | undefined;
  dataSource?: DataSourceInfo | null;
  index?: string;
  limit?: number;
}) {
  const top = [...(dependencies ?? [])]
    .filter((d) => d.totalSeconds > 0)
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .slice(0, limit);
  if (top.length === 0) return null;

  const max = top[0].totalSeconds;

  return (
    <ChartCard
      index={index}
      title="Libraries in use"
      subtitle="Packages in code edited — last 30 days"
      action={dataSource ? <DataSourceBadge info={dataSource} /> : undefined}
      expandable={false}
      fullWidth
    >
      <div className="hidden grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,2fr)_4rem] gap-6 border-b border-border pb-3 micro-cap text-ink-mute md:grid">
        <span>No.</span>
        <span>Package</span>
        <span>Relative time</span>
        <span className="text-right">Hours</span>
      </div>
      <ol className="group/list border-t border-border md:border-t-0">
        {top.map((dep, i) => (
          <li
            key={dep.name}
            className="grid grid-cols-[2rem_minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-2 border-b border-border py-3 transition-[opacity,background-color] duration-200 hover:bg-surface md:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,2fr)_4rem] md:gap-6 md:group-hover/list:opacity-40 md:hover:opacity-100!"
          >
            <span className="micro-cap tabular-nums text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
            <span className="truncate font-mono text-sm text-foreground" title={dep.name}>
              {dep.name}
            </span>
            <span className="col-span-3 col-start-1 row-start-2 md:col-span-1 md:col-start-auto md:row-start-auto">
              <ProgressBar value={(dep.totalSeconds / max) * 100} height={2} ticks />
            </span>
            <span className="text-right font-mono text-sm tabular-nums text-foreground">
              {(dep.totalSeconds / 3600).toFixed(1)}
              <span className="text-muted-foreground">h</span>
            </span>
          </li>
        ))}
      </ol>
    </ChartCard>
  );
}
