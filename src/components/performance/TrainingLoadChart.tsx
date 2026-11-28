"use client";

import {
  ComposedChart, Bar, Line, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend,
} from "recharts";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import type { TrainingLoadWeek } from "@/types/health";
import { CHART, SERIES_DASH, activeDot, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";

interface Props {
  data: TrainingLoadWeek[];
  index?: string;
}

function fmtDate(s: string) {
  const d = new Date(s + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

const SPIKE_FILL = CHART.SERIES_1;
const NORMAL_FILL = CHART.SERIES_4;

export default function TrainingLoadChart({ data, index }: Props) {
  const s = useSeriesToggle();
  const anim = useChartAnimation();
  const spikeCount = data.filter((w) => w.spike).length;
  const xInterval = Math.max(0, Math.floor(data.length / 8) - 1);

  return (
    <ChartCard
      index={index}
      title="Weekly Training Load"
      subtitle={`${data.length} weeks · 4-week rolling avg · ${spikeCount} spike week${spikeCount !== 1 ? "s" : ""} (>20% jump)`}
    >
      {data.length === 0 ? (
        <ChartEmpty height={280} />
      ) : (
        <>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="week" {...axisProps} tickFormatter={fmtDate} interval={xInterval} />
              <YAxis
                {...axisProps}
                axisLine={false}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                width={40}
              />
              <Tooltip
                {...tooltipProps}
                cursor={barCursor}
                labelFormatter={(l: unknown) => fmtDate(l as string)}
                formatter={(v: unknown, name: unknown) => {
                  const n = Number(v);
                  return [
                    name === "Weekly load" ? n.toLocaleString() : Math.round(n).toLocaleString(),
                    String(name),
                  ];
                }}
              />
              <Legend {...s.legendProps} />
              <Bar
                dataKey="load"
                name="Weekly load"
                fill={NORMAL_FILL}
                maxBarSize={12}
                hide={s.isHidden("load")}
                {...anim}
              >
                {data.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={entry.spike ? SPIKE_FILL : NORMAL_FILL}
                    fillOpacity={s.opacity("load")}
                  />
                ))}
              </Bar>
              <Line
                dataKey="rolling4"
                name="4-wk avg"
                stroke={CHART.SERIES_2}
                strokeDasharray={SERIES_DASH[1]}
                strokeWidth={1.5}
                dot={false}
                connectNulls
                activeDot={activeDot(CHART.SERIES_2)}
                hide={s.isHidden("rolling4")}
                strokeOpacity={s.opacity("rolling4")}
                {...anim}
              />
            </ComposedChart>
          </ResponsiveContainer>

          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border pt-3">
            <div className="flex items-center gap-2">
              <span aria-hidden className="size-2.5" style={{ backgroundColor: SPIKE_FILL }} />
              <span className="micro-cap text-muted-foreground">Spike week (&gt;20% jump)</span>
            </div>
            <div className="flex items-center gap-2">
              <span aria-hidden className="size-2.5" style={{ backgroundColor: NORMAL_FILL }} />
              <span className="micro-cap text-muted-foreground">Normal week</span>
            </div>
          </div>
        </>
      )}
    </ChartCard>
  );
}
