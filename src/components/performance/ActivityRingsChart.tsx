"use client";

import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  ReferenceLine, Legend,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import type { AggregatedRings } from "@/lib/filterUtils";
import { SERIES, SERIES_DASH, activeDot, axisProps, gridProps, tooltipProps } from "@/lib/chartTheme";
import { refLabel, refLineProps } from "./chartBits";

interface Props {
  data: AggregatedRings[];
  granularity: "daily" | "weekly" | "monthly";
  index?: string;
}

function fmtDate(date: string, gran: "daily" | "weekly" | "monthly") {
  const d = new Date(date + "T00:00:00Z");
  if (gran === "monthly")
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Move / Exercise / Stand → three grayscale steps, each with its own dash. */
const RINGS = [
  { key: "move", name: "Move", i: 0 },
  { key: "exercise", name: "Exercise", i: 1 },
  { key: "stand", name: "Stand", i: 2 },
] as const;

export default function ActivityRingsChart({ data, granularity, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();
  const xInterval = Math.max(0, Math.floor(data.length / 7) - 1);
  const label = granularity === "monthly" ? "Monthly" : "Weekly";

  return (
    <ChartCard
      index={index}
      title="Activity Ring Completion"
      subtitle={`${label} avg % — Move / Exercise / Stand (capped at 150%)`}
    >
      {data.length === 0 ? (
        <ChartEmpty height={260} />
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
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
              tickFormatter={(v) => `${v}%`}
              domain={[0, 150]}
              width={40}
            />
            <ReferenceLine y={100} {...refLineProps} label={refLabel("Goal 100%")} />
            <Tooltip
              {...tooltipProps}
              labelFormatter={(l: unknown) => fmtDate(l as string, granularity)}
              formatter={(v: unknown, name: unknown) => [`${Number(v)}%`, String(name)]}
            />
            <Legend {...s.legendProps} />
            {RINGS.map((r) => (
              <Line
                key={r.key}
                dataKey={r.key}
                name={r.name}
                stroke={SERIES[r.i]}
                strokeDasharray={SERIES_DASH[r.i]}
                strokeWidth={r.i === 0 ? 2 : 1.5}
                dot={false}
                connectNulls
                activeDot={activeDot(SERIES[r.i])}
                hide={s.isHidden(r.key)}
                strokeOpacity={s.opacity(r.key)}
                {...anim}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
