"use client";

import {
  ComposedChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  ReferenceLine,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation } from "@/components/ui/chart-kit";
import type { AggregatedActivity } from "@/lib/filterUtils";
import { CHART, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import { refLabel, refLineProps } from "./chartBits";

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

export default function ExerciseTimeChart({ data, granularity, index }: Props) {
  const anim = useChartAnimation();
  const xInterval = Math.max(0, Math.floor(data.length / 7) - 1);
  const subtitle =
    granularity === "daily"
      ? "Daily exercise minutes — WHO 30 min/day"
      : granularity === "weekly"
      ? "Weekly avg per day — WHO 30 min/day guideline"
      : "Monthly avg per day — WHO 30 min/day guideline";

  return (
    <ChartCard index={index} title="Exercise Time" subtitle={subtitle}>
      {data.length === 0 ? (
        <ChartEmpty height={260} />
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="date"
              {...axisProps}
              tickFormatter={(d) => fmtDate(d, granularity)}
              interval={xInterval}
            />
            <YAxis {...axisProps} axisLine={false} tickFormatter={(v) => `${v}m`} width={36} />
            <Tooltip
              {...tooltipProps}
              cursor={barCursor}
              labelFormatter={(l: unknown) => fmtDate(l as string, granularity)}
              formatter={(v: unknown) => [`${Number(v)} min`, granularity === "daily" ? "Exercise min" : "Daily avg"]}
            />
            <ReferenceLine y={30} {...refLineProps} label={refLabel("WHO 30m")} />
            <Bar
              dataKey="exercise_min"
              name="exercise_min"
              fill={CHART.SERIES_2}
              maxBarSize={granularity === "daily" ? 6 : 16}
              {...anim}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
