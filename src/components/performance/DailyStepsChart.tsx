"use client";

import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ReferenceLine, CartesianGrid, Legend, Brush,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import type { AggregatedActivity } from "@/lib/filterUtils";
import { CHART, SERIES_DASH, activeDot, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import { brushProps, refLabel, refLineProps } from "./chartBits";

interface Props {
  data: AggregatedActivity[];
  granularity: "daily" | "weekly" | "monthly";
  stepThreshold: number;
  index?: string;
}

function fmtDate(date: string, granularity: "daily" | "weekly" | "monthly") {
  const d = new Date(date + "T00:00:00Z");
  if (granularity === "monthly")
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  if (granularity === "weekly")
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function subtitleFor(gran: "daily" | "weekly" | "monthly", n: number) {
  const label = gran === "daily" ? "days" : gran === "weekly" ? "weeks" : "months";
  return `${n} ${label} · ${gran} granularity · rolling 7-day avg`;
}

export default function DailyStepsChart({ data, granularity, stepThreshold, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();
  const xInterval = Math.max(0, Math.floor(data.length / 8) - 1);

  return (
    <ChartCard index={index} title="Steps" subtitle={subtitleFor(granularity, data.length)}>
      {data.length === 0 ? (
        <ChartEmpty height={304} />
      ) : (
        <ResponsiveContainer width="100%" height={304}>
          <ComposedChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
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
              formatter={(v: unknown, name: unknown) => {
                const n = Number(v);
                const label = granularity === "daily" ? "Steps" : `Avg steps/day`;
                return [n?.toLocaleString(), name === "Steps" ? label : "7d avg"];
              }}
            />
            <Legend {...s.legendProps} />
            <ReferenceLine
              y={stepThreshold}
              {...refLineProps}
              label={refLabel(`Goal ${stepThreshold.toLocaleString()}`)}
            />
            <Bar
              dataKey="steps"
              name="Steps"
              fill={CHART.SERIES_4}
              maxBarSize={granularity === "daily" ? 6 : 16}
              hide={s.isHidden("steps")}
              fillOpacity={s.opacity("steps")}
              {...anim}
            />
            {granularity !== "monthly" && (
              <Line
                dataKey="steps_rolling7"
                name="7d avg"
                stroke={CHART.SERIES_1}
                strokeDasharray={SERIES_DASH[0]}
                strokeWidth={2}
                dot={false}
                connectNulls
                activeDot={activeDot(CHART.SERIES_1)}
                hide={s.isHidden("steps_rolling7")}
                strokeOpacity={s.opacity("steps_rolling7")}
                {...anim}
              />
            )}
            {data.length > 14 && (
              <Brush
                dataKey="date"
                {...brushProps}
                tickFormatter={(d: string) => fmtDate(d, granularity)}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
