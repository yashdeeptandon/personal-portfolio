"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import { CHART, SERIES_DASH, activeDot, axisProps, gridProps, tooltipProps } from "@/lib/chartTheme";
import type { WeeklyTrend } from "@/types/health";

interface Props {
  data: WeeklyTrend[];
  index?: string;
}

function fmt(d: string) {
  const dt = new Date(d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const axisLabel = { fill: CHART.TICK_FILL, fontSize: 9, fontFamily: "var(--font-mono)" };

export default function HeartMetricsChart({ data, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();
  const last26 = data.slice(-26);
  const hasHRV = last26.some((d) => d.hrv_avg !== null);

  return (
    <ChartCard
      index={index}
      title="Heart Rate & HRV"
      subtitle="Weekly average resting HR (solid) + HRV (dashed) — last 26 weeks"
      fullWidth
    >
      {last26.length === 0 ? (
        <ChartEmpty height={260} />
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={last26} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="week_start" {...axisProps} tickFormatter={fmt} interval="preserveStartEnd" />
            <YAxis
              yAxisId="hr"
              orientation="left"
              {...axisProps}
              axisLine={false}
              domain={["auto", "auto"]}
              width={44}
              label={{ value: "BPM", angle: -90, position: "insideLeft", ...axisLabel }}
            />
            {hasHRV && (
              <YAxis
                yAxisId="hrv"
                orientation="right"
                {...axisProps}
                axisLine={false}
                domain={["auto", "auto"]}
                width={44}
                label={{ value: "MS", angle: 90, position: "insideRight", ...axisLabel }}
              />
            )}
            <Tooltip
              {...tooltipProps}
              labelFormatter={(l: unknown) => fmt(String(l))}
              formatter={(v: unknown, name: unknown) => [Number(v).toFixed(0), String(name)]}
            />
            <Legend {...s.legendProps} />
            <Line
              yAxisId="hr"
              type="monotone"
              dataKey="resting_hr_avg"
              name="Resting HR (bpm)"
              stroke={CHART.SERIES_1}
              strokeDasharray={SERIES_DASH[0]}
              strokeWidth={2}
              dot={false}
              activeDot={activeDot(CHART.SERIES_1)}
              connectNulls
              hide={s.isHidden("resting_hr_avg")}
              strokeOpacity={s.opacity("resting_hr_avg")}
              {...anim}
            />
            {hasHRV && (
              <Line
                yAxisId="hrv"
                type="monotone"
                dataKey="hrv_avg"
                name="HRV (ms)"
                stroke={CHART.SERIES_2}
                strokeDasharray={SERIES_DASH[1]}
                strokeWidth={1.5}
                dot={false}
                activeDot={activeDot(CHART.SERIES_2)}
                connectNulls
                hide={s.isHidden("hrv_avg")}
                strokeOpacity={s.opacity("hrv_avg")}
                {...anim}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
