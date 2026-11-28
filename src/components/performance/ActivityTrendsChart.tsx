"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import { CHART, activeDot, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import type { WeeklyTrend } from "@/types/health";

interface Props {
  data: WeeklyTrend[];
  index?: string;
}

function fmt(d: string) {
  const dt = new Date(d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function ActivityTrendsChart({ data, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();
  const last26 = data.slice(-26);

  return (
    <ChartCard
      index={index}
      title="Activity Trends"
      subtitle="Weekly average steps (bars) + active calories (line) — last 26 weeks"
      fullWidth
    >
      {last26.length === 0 ? (
        <ChartEmpty height={280} />
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={last26} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="week_start" {...axisProps} tickFormatter={fmt} interval="preserveStartEnd" />
            <YAxis
              yAxisId="steps"
              orientation="left"
              {...axisProps}
              axisLine={false}
              width={40}
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
            />
            <YAxis
              yAxisId="cal"
              orientation="right"
              {...axisProps}
              axisLine={false}
              width={40}
              tickFormatter={(v) => `${v}`}
            />
            <Tooltip
              {...tooltipProps}
              cursor={barCursor}
              labelFormatter={(l: unknown) => fmt(String(l))}
              formatter={(v: unknown, name: unknown) => [Number(v).toLocaleString(), String(name)]}
            />
            <Legend {...s.legendProps} />
            <Bar
              yAxisId="steps"
              dataKey="steps_avg"
              name="Avg steps"
              fill={CHART.SERIES_4}
              maxBarSize={16}
              hide={s.isHidden("steps_avg")}
              fillOpacity={s.opacity("steps_avg")}
              {...anim}
            />
            <Line
              yAxisId="cal"
              type="monotone"
              dataKey="active_calories_avg"
              name="Active cal"
              stroke={CHART.SERIES_1}
              strokeWidth={2}
              dot={false}
              activeDot={activeDot(CHART.SERIES_1)}
              hide={s.isHidden("active_calories_avg")}
              strokeOpacity={s.opacity("active_calories_avg")}
              {...anim}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
