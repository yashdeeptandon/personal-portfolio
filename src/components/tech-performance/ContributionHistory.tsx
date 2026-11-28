"use client";

import { useMemo, useState } from "react";
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { Segmented, useChartAnimation } from "@/components/ui/chart-kit";
import { SERIES, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import DataSourceBadge from "./DataSourceBadge";
import type { DataSourceInfo, GitHubHistoryData, GitHubYearlyTotals } from "@/types/techPerformance";

type Metric = Exclude<keyof GitHubYearlyTotals, "year">;

const METRICS: { value: Metric; label: string }[] = [
  { value: "contributions", label: "Contributions" },
  { value: "commits", label: "Commits" },
  { value: "pullRequests", label: "Pull requests" },
  { value: "reviews", label: "Reviews" },
  { value: "issues", label: "Issues" },
];

const LABEL: Record<Metric, string> = Object.fromEntries(METRICS.map((m) => [m.value, m.label])) as Record<
  Metric,
  string
>;

const fmt = (n: number) => n.toLocaleString("en-US");

/** Year-over-year GitHub totals, with a click-to-inspect readout per year. */
export default function ContributionHistory({
  history,
  dataSource,
  index = "02",
}: {
  history: GitHubHistoryData | null | undefined;
  dataSource?: DataSourceInfo | null;
  index?: string;
}) {
  const anim = useChartAnimation();
  const [metric, setMetric] = useState<Metric>("contributions");
  const [hovered, setHovered] = useState<number | null>(null);

  const years = useMemo(
    () => [...(history?.years ?? [])].sort((a, b) => a.year - b.year),
    [history]
  );
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  if (years.length === 0) return null;

  const currentYear = new Date().getFullYear();
  const selected = years.find((y) => y.year === selectedYear) ?? years[years.length - 1];
  const total = years.reduce((s, y) => s + y[metric], 0);
  const yearLabel = (y: number) => (y === currentYear ? `${y} · YTD` : String(y));

  return (
    <ChartCard
      index={index}
      title="Contribution history"
      subtitle={`${years[0].year}–${years[years.length - 1].year} · ${fmt(total)} ${LABEL[metric].toLowerCase()} total`}
      action={dataSource ? <DataSourceBadge info={dataSource} /> : undefined}
      fullWidth
    >
      <div className="mb-4">
        <Segmented options={METRICS} value={metric} onChange={setMetric} ariaLabel="Contribution metric" />
      </div>

      <div
        role="img"
        aria-label={`Bar chart of GitHub ${LABEL[metric].toLowerCase()} per year, ${years
          .map((y) => `${y.year}: ${fmt(y[metric])}`)
          .join(", ")}`}
      >
        <ResponsiveContainer width="100%" height={260}>
          <BarChart
            data={years}
            margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            onMouseLeave={() => setHovered(null)}
          >
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="year" {...axisProps} />
            <YAxis
              {...axisProps}
              axisLine={false}
              width={44}
              allowDecimals={false}
              tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
            />
            <Tooltip
              {...tooltipProps}
              cursor={barCursor}
              labelFormatter={(l: unknown) => yearLabel(Number(l))}
              formatter={(v: unknown) => [fmt(Number(v)), LABEL[metric]]}
            />
            <Bar
              dataKey={metric}
              name={LABEL[metric]}
              maxBarSize={56}
              cursor="pointer"
              onClick={(_, i) => setSelectedYear(years[i]?.year ?? null)}
              onMouseEnter={(_, i) => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              {...anim}
            >
              {years.map((y, i) => {
                const lit = hovered === i || (hovered === null && y.year === selected.year);
                return <Cell key={y.year} fill={SERIES[0]} fillOpacity={lit ? 1 : 0.3} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Readout: every metric for the selected year. Year picker doubles as the keyboard path. */}
      <div className="mt-5 border-t border-border pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <span className="micro-cap text-muted-foreground">
            Year <span className="text-foreground">{yearLabel(selected.year)}</span>
          </span>
          <Segmented
            options={years.map((y) => ({ value: String(y.year), label: String(y.year) }))}
            value={String(selected.year)}
            onChange={(v) => setSelectedYear(Number(v))}
            ariaLabel="Select year"
          />
        </div>
        <dl className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1" aria-live="polite">
          {METRICS.map((m) => (
            <div
              key={m.value}
              className={`px-4 py-3 transition-colors ${m.value === metric ? "bg-surface!" : ""}`}
            >
              <dt className="micro-cap text-muted-foreground">{m.label}</dt>
              <dd className="metric mt-1 text-2xl text-foreground">{fmt(selected[m.value])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </ChartCard>
  );
}
