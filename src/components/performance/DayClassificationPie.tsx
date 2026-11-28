"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation } from "@/components/ui/chart-kit";
import type { DailyActivity } from "@/types/health";
import { CHART, tooltipProps } from "@/lib/chartTheme";
import { PieActiveShape, pieSliceProps, staticLegendProps } from "./chartBits";

interface Props {
  data: DailyActivity[];
  stepThreshold?: number;
  index?: string;
}

export default function DayClassificationPie({ data, stepThreshold = 7500, index }: Props) {
  const anim = useChartAnimation();
  const active = data.filter((d) => (d.steps ?? 0) >= stepThreshold).length;
  const sedentary = data.filter((d) => (d.steps ?? 0) < 5000).length;
  const moderate = data.length - active - sedentary;

  const slices = [
    { name: `Active (≥${stepThreshold.toLocaleString()})`, value: active, color: CHART.SERIES_1 },
    { name: "Moderate (5k–goal)", value: moderate, color: CHART.SERIES_3 },
    { name: "Sedentary (<5,000)", value: sedentary, color: CHART.SERIES_5 },
  ].filter((s) => s.value > 0);

  return (
    <ChartCard
      index={index}
      title="Day Classification"
      subtitle={`${data.length} days · step goal ${stepThreshold.toLocaleString()}`}
    >
      {slices.length === 0 ? (
        <ChartEmpty height={240} />
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={slices}
              cx="50%"
              cy="45%"
              outerRadius={80}
              innerRadius={45}
              dataKey="value"
              nameKey="name"
              {...pieSliceProps}
              activeShape={PieActiveShape}
              {...anim}
            >
              {slices.map((s) => (
                <Cell key={s.name} fill={s.color} />
              ))}
            </Pie>
            <Tooltip
              {...tooltipProps}
              cursor={false}
              formatter={(v: unknown, name: unknown) => {
                const n = Number(v);
                return [`${n} days (${Math.round((n / data.length) * 100)}%)`, String(name)];
              }}
            />
            <Legend {...staticLegendProps} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
