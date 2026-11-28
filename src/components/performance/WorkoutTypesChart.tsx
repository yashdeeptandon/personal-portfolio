"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation } from "@/components/ui/chart-kit";
import { SERIES, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import type { WorkoutType } from "@/types/health";

interface Props {
  data: WorkoutType[];
  index?: string;
}

export default function WorkoutTypesChart({ data, index }: Props) {
  const anim = useChartAnimation();
  const top8 = data.slice(0, 8);

  return (
    <ChartCard index={index} title="Workout Types" subtitle="Sessions by activity type — all time">
      {top8.length === 0 ? (
        <ChartEmpty height={240} />
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart layout="vertical" data={top8} margin={{ top: 4, right: 40, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} horizontal={false} vertical />
            <XAxis type="number" {...axisProps} axisLine={false} />
            <YAxis type="category" dataKey="type" {...axisProps} axisLine={false} width={90} />
            <Tooltip
              {...tooltipProps}
              cursor={barCursor}
              formatter={(v: unknown) => [String(v), "Sessions"]}
            />
            <Bar dataKey="count" name="Sessions" maxBarSize={20} {...anim}>
              {top8.map((entry, i) => (
                <Cell key={entry.type} fill={SERIES[Math.min(i, SERIES.length - 1)]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
