"use client";

import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import type { AggregatedActivity } from "@/lib/filterUtils";
import { CHART, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";

interface Props {
  data: AggregatedActivity[];
  granularity: "daily" | "weekly" | "monthly";
  index?: string;
}

function fmtDate(date: string, gran: "daily" | "weekly" | "monthly") {
  const d = new Date(date + "T00:00:00Z");
  if (gran === "monthly")
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default function StackedCaloriesChart({ data, granularity, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();
  const xInterval = Math.max(0, Math.floor(data.length / 7) - 1);
  const title =
    granularity === "daily"
      ? "Daily Calories"
      : granularity === "weekly"
      ? "Weekly Calories"
      : "Monthly Calories";
  const barSize = granularity === "daily" ? 6 : 20;

  return (
    <ChartCard index={index} title={title} subtitle="Active + basal energy burned">
      {data.length === 0 ? (
        <ChartEmpty height={260} />
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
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
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
              width={36}
            />
            <Tooltip
              {...tooltipProps}
              cursor={barCursor}
              labelFormatter={(l: unknown) => fmtDate(l as string, granularity)}
              formatter={(v: unknown, name: unknown) => [Number(v).toLocaleString() + " kcal", String(name)]}
            />
            <Legend {...s.legendProps} />
            <Bar
              dataKey="active_calories"
              name="Active Cal"
              stackId="a"
              fill={CHART.SERIES_1}
              maxBarSize={barSize}
              hide={s.isHidden("active_calories")}
              fillOpacity={s.opacity("active_calories")}
              {...anim}
            />
            <Bar
              dataKey="basal_calories"
              name="Basal Cal"
              stackId="a"
              fill={CHART.SERIES_4}
              maxBarSize={barSize}
              hide={s.isHidden("basal_calories")}
              fillOpacity={s.opacity("basal_calories")}
              {...anim}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
