"use client";

import { Sector, type PieSectorDataItem } from "recharts";
import { CHART } from "@/lib/chartTheme";

/** Dashed muted reference line props for <ReferenceLine>. */
export const refLineProps = {
  stroke: "var(--muted-foreground)",
  strokeDasharray: "4 4",
  strokeWidth: 1,
} as const;

/** Micro-cap mono label for a <ReferenceLine>. */
export function refLabel(value: string, position: "right" | "insideTopRight" | "insideTopLeft" | "top" = "insideTopRight") {
  return {
    value: value.toUpperCase(),
    position,
    fill: "var(--muted-foreground)",
    fontSize: 9,
    fontFamily: "var(--font-mono)",
    letterSpacing: "0.12em",
  };
}

/** Pie slice separators: 1px background-coloured stroke. */
export const pieSliceProps = {
  stroke: CHART.BACKGROUND,
  strokeWidth: 1,
} as const;

/** Hovered pie slice grows outward by 6px. */
export function PieActiveShape(props: PieSectorDataItem) {
  const { cx, cy, innerRadius, outerRadius = 0, startAngle, endAngle, fill } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={outerRadius + 6}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
      stroke={CHART.BACKGROUND}
      strokeWidth={1}
    />
  );
}

/** Styled range selector for long daily series. */
export const brushProps = {
  height: 24,
  travellerWidth: 8,
  stroke: "var(--border)",
  fill: "var(--background)",
} as const;

/** Static (non-toggling) legend in the mono micro-cap style, for pies. */
export const staticLegendProps = {
  iconType: "square" as const,
  iconSize: 8,
  wrapperStyle: {
    fontSize: 10,
    fontFamily: "var(--font-mono)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.1em",
    color: CHART.TICK_FILL,
  },
};
