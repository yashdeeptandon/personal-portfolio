"use client";

import { useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation } from "@/components/ui/chart-kit";
import type { DailyHeart } from "@/types/health";
import { toWeeklyHeart, toMonthlyHeart } from "@/lib/filterUtils";
import { CHART, activeDot, axisProps, gridProps, tooltipProps } from "@/lib/chartTheme";
import { refLabel, refLineProps } from "./chartBits";

interface Props {
  data: DailyHeart[];
  granularity: "daily" | "weekly" | "monthly";
  index?: string;
}

function fmtDate(date: string, gran: "daily" | "weekly" | "monthly") {
  const d = new Date(date + "T00:00:00Z");
  if (gran === "monthly")
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default function SpO2Chart({ data, granularity, index }: Props) {
  const anim = useChartAnimation();
  const display = useMemo(() => {
    if (granularity === "weekly") {
      return toWeeklyHeart(data).filter((d) => d.spo2 !== null);
    }
    if (granularity === "monthly") {
      return toMonthlyHeart(data).filter((d) => d.spo2 !== null);
    }
    // daily — thin to max 180 points
    const filtered = data.filter((d) => d.spo2 !== null);
    if (filtered.length <= 180) return filtered;
    const step = Math.ceil(filtered.length / 180);
    return filtered.filter((_, i) => i % step === 0);
  }, [data, granularity]);

  if (!display.length) {
    return (
      <ChartCard index={index} title="Blood Oxygen (SpO₂)" subtitle="No SpO₂ data available">
        <ChartEmpty height={192} label="No SpO₂ readings in selected range" />
      </ChartCard>
    );
  }

  const vals = display.map((d) => d.spo2!).filter((v) => v !== null && v !== undefined);
  const minVal = Math.floor(Math.min(...vals) - 1);
  const xInterval = Math.max(0, Math.floor(display.length / 6) - 1);

  return (
    <ChartCard
      index={index}
      title="Blood Oxygen (SpO₂)"
      subtitle={`${display.length} ${granularity === "monthly" ? "months" : granularity === "weekly" ? "weeks" : "days"} · 95% threshold`}
    >
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={display} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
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
            domain={[minVal, 101]}
            tickFormatter={(v) => `${v}%`}
            width={40}
          />
          <ReferenceLine y={95} {...refLineProps} label={refLabel("95%")} />
          <Tooltip
            {...tooltipProps}
            labelFormatter={(l: unknown) => fmtDate(l as string, granularity)}
            formatter={(v: unknown) => [`${Number(v)}%`, "SpO₂"]}
          />
          <Area
            dataKey="spo2"
            stroke={CHART.SERIES_1}
            strokeWidth={1.5}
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
