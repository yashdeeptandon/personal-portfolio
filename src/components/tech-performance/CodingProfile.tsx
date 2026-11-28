"use client";

import { Trophy, Clock, Infinity as InfinityIcon, Flame, Eye } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import StatCard from "@/components/ui/StatCard";
import DataSourceBadge from "./DataSourceBadge";
import { formatDay, hmParts } from "./format";
import type { DataSourceInfo, WakaTimeSummaryData } from "@/types/techPerformance";

// Static class strings so Tailwind can see them.
const COLS: Record<number, string> = {
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1",
};

/** Long-run coding profile: best day, daily average, lifetime hours, streaks. */
export default function CodingProfile({
  summary,
  totalReviews,
  dataSource,
  index = "02",
}: {
  summary: WakaTimeSummaryData | null | undefined;
  totalReviews?: number | null;
  dataSource?: DataSourceInfo | null;
  index?: string;
}) {
  if (!summary) return null;

  const best = hmParts(summary.bestDaySeconds);
  const avg = hmParts(summary.dailyAverageSeconds);
  const showReviews = (totalReviews ?? 0) > 0;

  const cards = [
    {
      label: "Best day",
      value: best.value,
      suffix: best.suffix,
      icon: <Trophy aria-hidden />,
      sub: formatDay(summary.bestDayDate) ?? "WakaTime",
    },
    {
      label: "Daily average",
      value: avg.value,
      suffix: avg.suffix,
      icon: <Clock aria-hidden />,
      sub: "on days with activity",
    },
    {
      label: "All-time coding",
      value: Math.round(summary.allTimeSeconds / 3600),
      suffix: "h",
      icon: <InfinityIcon aria-hidden />,
      sub: "since tracking began",
    },
    {
      label: "Longest streak",
      value: summary.longestStreak,
      suffix: summary.longestStreak === 1 ? " day" : " days",
      icon: <Flame aria-hidden />,
      sub: `current: ${summary.currentStreak} ${summary.currentStreak === 1 ? "day" : "days"}`,
    },
    ...(showReviews
      ? [
          {
            label: "Code reviews",
            value: totalReviews as number,
            suffix: "",
            icon: <Eye aria-hidden />,
            sub: "PR reviews · last 12 months",
          },
        ]
      : []),
  ];

  return (
    <ChartCard
      index={index}
      title="Coding profile"
      subtitle="Long-run habits from WakaTime"
      action={dataSource ? <DataSourceBadge info={dataSource} /> : undefined}
      expandable={false}
    >
      <div className={`hairline-grid ${COLS[cards.length]} *:border-0 *:transition-colors *:hover:bg-surface`}>
        {cards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </div>
    </ChartCard>
  );
}
