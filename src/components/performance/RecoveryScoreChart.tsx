"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation } from "@/components/ui/chart-kit";
import { CHART, activeDot, axisProps, gridProps, tooltipProps } from "@/lib/chartTheme";
import type { WeeklyTrend } from "@/types/health";
import { refLabel, refLineProps } from "./chartBits";

interface Props {
  data: WeeklyTrend[];
  index?: string;
}

function fmt(d: string) {
  const dt = new Date(d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Grayscale zone bands — denser fill = better recovery. */
const ZONES = [
  { y1: 0, y2: 40, label: "Low", opacity: 0.02 },
  { y1: 40, y2: 70, label: "Moderate", opacity: 0.05 },
  { y1: 70, y2: 100, label: "Good", opacity: 0.09 },
] as const;

export default function RecoveryScoreChart({ data, index }: Props) {
  const anim = useChartAnimation();
  const last26 = data.filter((d) => d.recovery_avg !== null).slice(-26);

  if (!last26.length) {
    return (
      <ChartCard index={index} title="Recovery Score" subtitle="Insufficient HRV + RHR data">
        <ChartEmpty height={240} label="No recovery data available" />
      </ChartCard>
    );
  }

  return (
    <ChartCard
      index={index}
      title="Recovery Score"
      subtitle="Weekly composite (HRV + resting HR) — last 26 weeks"
    >
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={last26} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          {ZONES.map((z) => (
            <ReferenceArea
              key={z.label}
              y1={z.y1}
              y2={z.y2}
              fill="var(--foreground)"
              fillOpacity={z.opacity}
              stroke="none"
              ifOverflow="hidden"
              label={refLabel(z.label, "insideTopLeft")}
            />
          ))}
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="week_start" {...axisProps} tickFormatter={fmt} interval="preserveStartEnd" />
          <YAxis domain={[0, 100]} {...axisProps} axisLine={false} width={32} />
          <ReferenceLine y={70} {...refLineProps} />
          <ReferenceLine y={40} {...refLineProps} />
          <Tooltip
            {...tooltipProps}
            labelFormatter={(l: unknown) => fmt(String(l))}
            formatter={(v: unknown) => [Number(v).toFixed(0), "Recovery score"]}
          />
          <Area
            type="monotone"
            dataKey="recovery_avg"
            name="Recovery score"
            stroke={CHART.SERIES_1}
            strokeWidth={2}
            fill={CHART.SERIES_1}
            fillOpacity={0.1}
            dot={false}
            activeDot={activeDot(CHART.SERIES_1)}
            connectNulls
            {...anim}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
