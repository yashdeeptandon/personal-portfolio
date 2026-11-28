"use client";

import ChartCard from "@/components/ui/ChartCard";
import Sparkline from "@/components/ui/Sparkline";
import ProgressBar from "@/components/ui/ProgressBar";
import { ChartEmpty } from "@/components/ui/chart-kit";
import DataSourceBadge from "./DataSourceBadge";
import type { SkillsSectionData } from "@/types/techPerformance";

function formatHours(seconds: number): string {
  const hours = seconds / 3600;
  if (hours < 1) return `${Math.round(seconds / 60)}m`;
  return `${hours.toFixed(1)}h`;
}

function Rank({ n }: { n: number }) {
  return <span className="micro-cap w-6 shrink-0 tabular-nums text-ink-mute">{String(n).padStart(2, "0")}</span>;
}

export default function SkillSignals({ data }: { data: SkillsSectionData }) {
  const topByTime = data.byCodingTime.slice(0, 8);
  const topByRepos = data.byRepos.slice(0, 8);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ChartCard
        index="01"
        title="Languages by coding time"
        subtitle="Last 30 days, from WakaTime"
        action={<DataSourceBadge info={data.dataSources.wakatime} />}
        expandable={false}
      >
        {topByTime.length === 0 ? (
          <ChartEmpty height={200} label="No WakaTime data yet" />
        ) : (
          <ul className="border-t border-border">
            {topByTime.map((lang, i) => (
              <li key={lang.name} className="flex items-center gap-3 border-b border-border py-3">
                <Rank n={i + 1} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm text-foreground">{lang.name}</span>
                    <span className="micro-cap shrink-0 tabular-nums text-muted-foreground">
                      {formatHours(lang.totalSeconds)} · {lang.pct.toFixed(0)}%
                    </span>
                  </div>
                  <ProgressBar value={Math.min(lang.pct, 100)} height={2} />
                </div>
                {lang.trend && lang.trend.some((v) => v > 0) && (
                  <div className="w-20 shrink-0" aria-label={`${lang.name} weekly coding-time trend`}>
                    <Sparkline data={lang.trend} formatValue={(v) => `${formatHours(v * 60)}/wk`} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ChartCard>

      <ChartCard
        index="02"
        title="Languages across repos"
        subtitle="By source bytes, all public repos"
        action={<DataSourceBadge info={data.dataSources.github} />}
        expandable={false}
      >
        {topByRepos.length === 0 ? (
          <ChartEmpty height={200} label="No GitHub data yet" />
        ) : (
          <ul className="border-t border-border">
            {topByRepos.map((lang, i) => (
              <li key={lang.name} className="flex items-center gap-3 border-b border-border py-3">
                <Rank n={i + 1} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm text-foreground">{lang.name}</span>
                    <span className="micro-cap shrink-0 tabular-nums text-muted-foreground">{lang.pct.toFixed(0)}%</span>
                  </div>
                  <ProgressBar value={Math.min(lang.pct, 100)} height={2} fillClassName="bg-muted-foreground" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </ChartCard>
    </div>
  );
}
