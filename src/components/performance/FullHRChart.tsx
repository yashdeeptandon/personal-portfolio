"use client";

import { useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, Brush,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import type { DailyHeart } from "@/types/health";
import { toWeeklyHeart, toMonthlyHeart } from "@/lib/filterUtils";
import { SERIES, SERIES_DASH, activeDot, axisProps, gridProps, tooltipProps } from "@/lib/chartTheme";
import { brushProps } from "./chartBits";

interface Props {
  data: DailyHeart[];
  granularity: "daily" | "weekly" | "monthly";
  metrics: { avg: boolean; max: boolean; resting: boolean; hrv: boolean; spo2: boolean };
  index?: string;
}

function fmtDate(date: string, gran: "daily" | "weekly" | "monthly") {
  const d = new Date(date + "T00:00:00Z");
  if (gran === "monthly")
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Series order = grayscale step + dash index. */
const LINES = [
  { key: "hr_avg", name: "HR Avg", metric: "avg", i: 0 },
  { key: "hr_max", name: "HR Max", metric: "max", i: 1 },
  { key: "resting_hr", name: "Resting HR", metric: "resting", i: 2 },
] as const;

export default function FullHRChart({ data, granularity, metrics, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();
  const display = useMemo(() => {
    if (granularity === "weekly") return toWeeklyHeart(data);
    if (granularity === "monthly") return toMonthlyHeart(data);
    // daily — thin to max 180 points for legibility
    if (data.length <= 180) return data.map((d) => ({
      date: d.date,
      hr_avg: d.hr_avg,
      hr_max: d.hr_max,
      resting_hr: d.resting_hr,
      hrv_avg: d.hrv_avg,
      recovery_score: d.recovery_score,
      spo2: d.spo2,
    }));
    const step = Math.ceil(data.length / 180);
    return data.filter((_, i) => i % step === 0).map((d) => ({
      date: d.date,
      hr_avg: d.hr_avg,
      hr_max: d.hr_max,
      resting_hr: d.resting_hr,
      hrv_avg: d.hrv_avg,
      recovery_score: d.recovery_score,
      spo2: d.spo2,
    }));
  }, [data, granularity]);

  const xInterval = Math.max(0, Math.floor(display.length / 7) - 1);
  const activeCount = [metrics.avg, metrics.max, metrics.resting].filter(Boolean).length;
  if (activeCount === 0) {
    return (
      <ChartCard index={index} title="Heart Rate Trends" subtitle="No metrics selected — use filters above">
        <ChartEmpty height={192} label="Enable at least one HR metric in the filter bar" />
      </ChartCard>
    );
  }

  return (
    <ChartCard
      index={index}
      title="Heart Rate Trends"
      subtitle={`${display.length} ${granularity === "daily" ? "days" : granularity === "weekly" ? "weeks" : "months"} · avg / max / resting bpm`}
    >
      {display.length === 0 ? (
        <ChartEmpty height={304} />
      ) : (
        <ResponsiveContainer width="100%" height={304}>
          <LineChart data={display} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="date"
              {...axisProps}
              tickFormatter={(d) => fmtDate(d, granularity)}
              interval={xInterval}
            />
            <YAxis
              {...axisProps}
              axisLine={false}
              tickFormatter={(v) => `${v}`}
              domain={["auto", "auto"]}
              width={36}
            />
            <Tooltip
              {...tooltipProps}
              labelFormatter={(l: unknown) => fmtDate(l as string, granularity)}
              formatter={(v: unknown, name: unknown) => [`${Number(v)} bpm`, String(name)]}
            />
            <Legend {...s.legendProps} />
            {LINES.filter((l) => metrics[l.metric]).map((l) => (
              <Line
                key={l.key}
                dataKey={l.key}
                name={l.name}
                stroke={SERIES[l.i]}
                strokeDasharray={SERIES_DASH[l.i]}
                strokeWidth={l.i === 0 ? 2 : 1.5}
                dot={false}
                connectNulls
                activeDot={activeDot(SERIES[l.i])}
                hide={s.isHidden(l.key)}
                strokeOpacity={s.opacity(l.key)}
                {...anim}
              />
            ))}
            {display.length > 14 && (
              <Brush
                dataKey="date"
                {...brushProps}
                tickFormatter={(d: string) => fmtDate(d, granularity)}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
