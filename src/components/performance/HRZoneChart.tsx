"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation } from "@/components/ui/chart-kit";
import { SERIES, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import type { HRZone } from "@/types/health";

interface Props {
  data: HRZone[];
  index?: string;
}

/** Higher zones read darker: zone 1 → lightest step, zone 5 → ink. */
function zoneFill(i: number, n: number) {
  const step = Math.min(SERIES.length - 1, Math.max(0, n - 1 - i));
  return SERIES[step];
}

export default function HRZoneChart({ data, index }: Props) {
  const anim = useChartAnimation();

  return (
    <ChartCard index={index} title="Heart Rate Zones" subtitle="All-time % of readings in each zone">
      {data.length === 0 ? (
        <ChartEmpty height={240} />
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart layout="vertical" data={data} margin={{ top: 4, right: 32, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} horizontal={false} vertical />
            <XAxis
              type="number"
              domain={[0, 100]}
              {...axisProps}
              axisLine={false}
              tickFormatter={(v) => `${v}%`}
            />
            <YAxis type="category" dataKey="zone" {...axisProps} axisLine={false} width={80} />
            <Tooltip
              {...tooltipProps}
              cursor={barCursor}
              formatter={(v: unknown) => [`${v}%`, "% of readings"]}
            />
            <Bar dataKey="pct" maxBarSize={22} {...anim}>
              {data.map((entry, i) => (
                <Cell key={entry.zone} fill={zoneFill(i, Math.min(data.length, SERIES.length))} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
