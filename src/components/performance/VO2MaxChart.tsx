"use client";

import {
  ComposedChart, Scatter, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import type { VO2MaxData } from "@/types/health";
import { CHART, SERIES_DASH, activeDot, axisProps, gridProps, tooltipProps } from "@/lib/chartTheme";

interface Props {
  data: VO2MaxData | null;
  index?: string;
}

function fmtDate(s: string) {
  const d = new Date(s + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
}

export default function VO2MaxChart({ data, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();

  if (!data || !data.readings.length) {
    return (
      <ChartCard index={index} title="VO₂ Max" subtitle="No VO₂ Max readings available">
        <ChartEmpty height={256} label="No VO₂ Max data recorded" />
      </ChartCard>
    );
  }

  // For regression line: two-point dataset
  const reg = data.regression;

  // Merge scatter + monthly avg for display
  const merged = data.readings.map((r) => ({
    date: r.date,
    reading: r.value,
    monthKey: r.date.slice(0, 7),
  }));

  // Monthly avg overlaid
  const monthlyLine = data.monthly.map((m) => ({
    date: m.month + "-01",
    monthly_avg: m.avg,
  }));

  const allDates = [...merged.map((m) => m.date), ...monthlyLine.map((m) => m.date)].sort();
  const minVal = Math.floor(Math.min(...data.readings.map((r) => r.value ?? 40)) - 2);
  const maxVal = Math.ceil(Math.max(...data.readings.map((r) => r.value ?? 60)) + 2);

  // Build unified chart data
  const chartData = allDates.filter((v, i, a) => a.indexOf(v) === i).map((date) => {
    const reading = merged.find((m) => m.date === date)?.reading ?? null;
    const monthly_avg = monthlyLine.find((m) => m.date === date)?.monthly_avg ?? null;
    return { date, reading, monthly_avg };
  });

  return (
    <ChartCard
      index={index}
      title="VO₂ Max"
      subtitle={reg ? `Trend: ${reg.trend} · R²=${reg.r_squared}` : "VO₂ Max over time"}
    >
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis
            dataKey="date"
            {...axisProps}
            tickFormatter={fmtDate}
            interval={Math.floor(chartData.length / 5)}
          />
          <YAxis {...axisProps} axisLine={false} domain={[minVal, maxVal]} width={40} />
          <Tooltip
            {...tooltipProps}
            labelFormatter={(l: unknown) => fmtDate(l as string)}
            formatter={(v: unknown, name: unknown) => [
              `${Number(v).toFixed(1)} mL/kg/min`,
              String(name),
            ]}
          />
          <Legend {...s.legendProps} />
          <Scatter
            dataKey="reading"
            name="Reading"
            fill="var(--background)"
            stroke={CHART.SERIES_3}
            strokeWidth={1}
            shape="square"
            hide={s.isHidden("reading")}
            fillOpacity={s.opacity("reading")}
            strokeOpacity={s.opacity("reading")}
            {...anim}
          />
          <Line
            dataKey="monthly_avg"
            name="Monthly avg"
            stroke={CHART.SERIES_1}
            strokeDasharray={SERIES_DASH[0]}
            strokeWidth={2}
            dot={false}
            connectNulls
            activeDot={activeDot(CHART.SERIES_1)}
            hide={s.isHidden("monthly_avg")}
            strokeOpacity={s.opacity("monthly_avg")}
            {...anim}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
