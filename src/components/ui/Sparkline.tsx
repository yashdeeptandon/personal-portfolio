"use client";

import { ResponsiveContainer, LineChart, Line, Tooltip, YAxis } from "recharts";

interface SparklineProps {
  data: number[];
  color?: string;
  height?: number;
  /** Optional x labels for the hover readout (same length as data). */
  labels?: string[];
  /** Enable hover readout (default true). */
  interactive?: boolean;
  formatValue?: (v: number) => string;
}

/** Minimal trend line with an optional hover readout. */
export default function Sparkline({
  data,
  color = "var(--foreground)",
  height = 28,
  labels,
  interactive = true,
  formatValue = (v) => String(v),
}: SparklineProps) {
  const points = data.map((value, i) => ({ i, value, label: labels?.[i] ?? "" }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={points} margin={{ top: 3, right: 3, bottom: 3, left: 3 }}>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        {interactive && (
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "2 2" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as { value: number; label: string };
              return (
                <div className="border border-border bg-popover px-2 py-1 micro-cap text-foreground">
                  {p.label && <span className="text-muted-foreground mr-2">{p.label}</span>}
                  {formatValue(p.value)}
                </div>
              );
            }}
          />
        )}
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={1.25}
          dot={false}
          activeDot={{ r: 2.5, fill: "var(--background)", stroke: color, strokeWidth: 1.5 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
