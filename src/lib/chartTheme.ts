/**
 * Monochrome chart tokens. All values resolve to CSS variables defined in
 * globals.css, so charts follow light/dark automatically.
 *
 * Series are differentiated by grayscale step + dash pattern (SERIES_DASH),
 * never by hue.
 */
export const CHART = {
  AXIS_STROKE: "var(--chart-axis)",
  TICK_FILL: "var(--chart-tick)",
  GRID_STROKE: "var(--chart-grid)",
  GRID_OPACITY: 1,
  TOOLTIP_BG: "var(--popover)",
  TOOLTIP_BORDER: "var(--border)",
  HIGHLIGHT: "var(--chart-highlight)",
  BACKGROUND: "var(--background)",

  SERIES_1: "var(--chart-1)",
  SERIES_2: "var(--chart-2)",
  SERIES_3: "var(--chart-3)",
  SERIES_4: "var(--chart-4)",
  SERIES_5: "var(--chart-5)",

  /** @deprecated legacy names — map to the grayscale series ramp. */
  ACCENT_INDIGO: "var(--chart-1)",
  ACCENT_CYAN: "var(--chart-2)",
  ACCENT_AMBER: "var(--chart-3)",
  ACCENT_GREEN: "var(--chart-4)",
  ACCENT_RED: "var(--chart-5)",
} as const;

export const SERIES = [CHART.SERIES_1, CHART.SERIES_2, CHART.SERIES_3, CHART.SERIES_4, CHART.SERIES_5] as const;

/** Dash patterns paired with SERIES by index. "" = solid. */
export const SERIES_DASH = ["", "6 3", "2 3", "8 3 2 3", "1 2"] as const;

/** Heatmap scale, 0 (empty) → 4 (max). */
export const HEAT = ["var(--heat-0)", "var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"] as const;

/** Map a value onto the 5-step heat scale given threshold breakpoints (ascending, length 4). */
export function heatColor(value: number, thresholds: [number, number, number, number]): string {
  if (value <= 0) return HEAT[0];
  if (value < thresholds[1]) return HEAT[1];
  if (value < thresholds[2]) return HEAT[2];
  if (value < thresholds[3]) return HEAT[3];
  return HEAT[4];
}

const MONO_FONT = "var(--font-mono)";

/** Spread onto <XAxis>/<YAxis>. */
export const axisProps = {
  tick: { fill: CHART.TICK_FILL, fontSize: 10, fontFamily: MONO_FONT, letterSpacing: "0.06em" },
  axisLine: { stroke: CHART.AXIS_STROKE },
  tickLine: false,
} as const;

/** Spread onto <CartesianGrid>. Horizontal hairlines only. */
export const gridProps = {
  stroke: CHART.GRID_STROKE,
  strokeOpacity: 1,
  vertical: false,
} as const;

/** Spread onto a Recharts <Tooltip> for the monochrome readout. */
export const tooltipProps = {
  contentStyle: {
    background: CHART.TOOLTIP_BG,
    border: `1px solid ${CHART.TOOLTIP_BORDER}`,
    borderRadius: 0,
    padding: "8px 10px",
    boxShadow: "none",
  },
  labelStyle: {
    color: "var(--muted-foreground)",
    fontSize: 10,
    fontFamily: MONO_FONT,
    textTransform: "uppercase" as const,
    letterSpacing: "0.1em",
    marginBottom: 4,
  },
  itemStyle: {
    color: "var(--popover-foreground)",
    fontSize: 12,
    fontFamily: MONO_FONT,
    padding: 0,
  },
  cursor: { stroke: "var(--muted-foreground)", strokeDasharray: "2 2", strokeWidth: 1 },
} as const;

/** Bar-chart cursor: subtle column highlight instead of a crosshair. */
export const barCursor = { fill: "var(--foreground)", fillOpacity: 0.06 } as const;

/** Hover dot for lines/areas. */
export function activeDot(color: string = CHART.HIGHLIGHT) {
  return { r: 3.5, fill: CHART.BACKGROUND, stroke: color, strokeWidth: 1.5 };
}
