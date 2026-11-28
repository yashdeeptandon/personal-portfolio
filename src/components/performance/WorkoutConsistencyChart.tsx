"use client";

import { Bar, CartesianGrid, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation } from "@/components/ui/chart-kit";
import { CHART, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import type { MonthlyPoint } from "@/types/health";
import { refLabel, refLineProps } from "./chartBits";

interface Props {
  data: MonthlyPoint[];
  index?: string;
}

export default function WorkoutConsistencyChart({ data, index }: Props) {
  const anim = useChartAnimation();
  const formatted = data.map((d) => ({
    ...d,
    label: d.month.slice(0, 7),
  }));

  return (
    <ChartCard index={index} title="Monthly Workout Days" subtitle="Days trained per month — last 24 months">
      {formatted.length === 0 ? (
        <ChartEmpty height={240} />
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={formatted} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={28} />
            <YAxis {...axisProps} axisLine={false} domain={[0, 31]} width={28} />
            <ReferenceLine y={20} {...refLineProps} label={refLabel("Goal 20d")} />
            <Tooltip
              {...tooltipProps}
              cursor={barCursor}
              formatter={(v: unknown) => [String(v), "Workout days"]}
            />
            <Bar dataKey="workout_days" name="Workout days" fill={CHART.SERIES_2} maxBarSize={20} {...anim} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
