"use client";

import { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { ArrowLeft, ArrowRight, Map as MapIcon, Footprints, X } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import Badge from "@/components/ui/Badge";
import { ChartEmpty, Segmented, useChartAnimation } from "@/components/ui/chart-kit";
import type { RunningAnalytics, RouteSummary, RouteTrackPoint } from "@/types/health";
import { CHART, activeDot, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import { PieActiveShape, pieSliceProps, staticLegendProps } from "./chartBits";

const RouteMapClient = dynamic(() => import("./RouteMapClient"), {
  ssr: false,
  loading: () => (
    <div className="micro-cap flex h-full w-full items-center justify-center bg-surface text-muted-foreground">
      Loading map…
    </div>
  ),
});

interface Props {
  analytics: RunningAnalytics | null;
  routes: RouteSummary[];
}

function fmtPace(minPerKm: number | null): string {
  if (!minPerKm || minPerKm <= 0) return "—";
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${String(secs).padStart(2, "0")}/km`;
}

function Readout({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-3 p-4 transition-colors hover:bg-surface md:p-5">
      <span className="micro-cap text-muted-foreground">{label}</span>
      <span className="metric text-2xl text-foreground md:text-3xl">{value}</span>
      {sub && <span className="caption text-muted-foreground">{sub}</span>}
    </div>
  );
}

const TH = "micro-cap pb-3 font-normal text-muted-foreground";
const TD = "py-2.5 font-mono text-xs tabular-nums";

const pagerBtn =
  "micro-cap inline-flex items-center gap-1.5 border border-border px-3 py-1.5 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

export default function RunningTab({ analytics, routes }: Props) {
  const anim = useChartAnimation();
  const [trendView, setTrendView] = useState<"weekly" | "monthly">("monthly");
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [trackData, setTrackData] = useState<RouteTrackPoint[] | null>(null);
  const [loadingTrack, setLoadingTrack] = useState(false);
  const [runsPage, setRunsPage] = useState(0);
  const PAGE_SIZE = 30;

  const totals = analytics?.totals;
  const allRuns = analytics?.all_runs ?? [];
  const weeklyData = analytics?.weekly ?? [];
  const monthlyData = analytics?.monthly ?? [];
  const byYear = analytics?.by_year ?? [];

  // Load GPS track when outdoor run selected
  useEffect(() => {
    if (!selectedRouteId) { setTrackData(null); return; }
    setLoadingTrack(true);
    setTrackData(null);
    fetch(`/api/health/route-tracks/${selectedRouteId}`)
      .then<{ id: string; points: RouteTrackPoint[] }>((r) => r.json())
      .then((d) => setTrackData(d.points))
      .catch(() => setTrackData([]))
      .finally(() => setLoadingTrack(false));
  }, [selectedRouteId]);

  const trendData = useMemo((): Array<{ week?: string; month?: string; distance_km: number; runs: number }> => {
    if (trendView === "weekly") return weeklyData.slice(-52);
    return monthlyData.slice(-24);
  }, [trendView, weeklyData, monthlyData]);

  const pieData = [
    { name: "Outdoor", value: totals?.outdoor_runs ?? 0, color: CHART.SERIES_1 },
    { name: "Indoor / Treadmill", value: totals?.indoor_runs ?? 0, color: CHART.SERIES_4 },
  ].filter((d) => d.value > 0);

  // Rolling 40-run pace trend (most recent first → reverse for chart)
  const paceTrend = useMemo(() => {
    return allRuns
      .filter((r) => r.pace_min_per_km && r.distance_km && r.distance_km >= 1)
      .slice(0, 40)
      .reverse()
      .map((r, i) => ({
        i: i + 1,
        pace: r.pace_min_per_km,
        date: r.date,
        dist: r.distance_km,
      }));
  }, [allRuns]);

  const paginatedRuns = useMemo(
    () => allRuns.slice(runsPage * PAGE_SIZE, (runsPage + 1) * PAGE_SIZE),
    [allRuns, runsPage]
  );
  const totalPages = Math.ceil(allRuns.length / PAGE_SIZE);

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? null;

  if (!analytics || allRuns.length === 0) {
    return (
      <div className="border border-dashed border-border p-12 text-center">
        <p className="micro-cap text-foreground">No running data found</p>
        <p className="caption mt-2 text-muted-foreground">Upload Apple Health export to populate running analytics.</p>
      </div>
    );
  }

  const toggleRoute = (routeId: string | null | undefined, isOutdoor: boolean, isSelected: boolean) => {
    if (!isOutdoor || !routeId) return;
    setSelectedRouteId(isSelected ? null : routeId);
  };

  return (
    <div className="space-y-4">
      {/* Stat readouts */}
      <div className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <Readout label="Total Runs" value={String(totals?.total_runs ?? 0)} sub={`${totals?.outdoor_runs ?? 0} outdoor · ${totals?.indoor_runs ?? 0} indoor`} />
        <Readout label="Total Distance" value={`${totals?.total_km?.toLocaleString() ?? "—"} km`} sub={`avg ${totals?.avg_distance_km ?? "—"} km/run`} />
        <Readout label="Total Time" value={`${totals?.total_duration_h ?? "—"} h`} sub="running time" />
        <Readout label="Avg Pace" value={fmtPace(totals?.avg_pace_min_per_km ?? null)} sub="min/km overall" />
        <Readout label="Best Pace" value={fmtPace(totals?.best_pace_min_per_km ?? null)} sub="≥1 km run" />
        <Readout label="Outdoor GPS" value={`${totals?.outdoor_runs ?? 0}`} sub={`${totals?.indoor_runs ?? 0} treadmill`} />
      </div>

      {/* Distance trend */}
      <ChartCard
        index="01"
        title="Running Distance"
        subtitle={trendView === "weekly" ? "Weekly km — last 52 weeks" : "Monthly km — last 24 months"}
        action={
          <Segmented
            ariaLabel="Distance trend granularity"
            options={[
              { label: "Weekly", value: "weekly" },
              { label: "Monthly", value: "monthly" },
            ]}
            value={trendView}
            onChange={setTrendView}
          />
        }
      >
        {trendData.length === 0 ? (
          <ChartEmpty height={240} />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={trendData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...gridProps} />
              <XAxis
                dataKey={trendView === "weekly" ? "week" : "month"}
                {...axisProps}
                interval={trendView === "weekly" ? 7 : 2}
                tickFormatter={(s: string) => s.slice(2, 7)}
              />
              <YAxis {...axisProps} axisLine={false} tickFormatter={(v) => `${v}km`} width={44} />
              <Tooltip
                {...tooltipProps}
                formatter={(v: unknown, name: unknown) => {
                  const n = String(name);
                  if (n === "distance_km") return [`${Number(v).toFixed(1)} km`, "Distance"] as [string, string];
                  if (n === "runs") return [String(v), "Runs"] as [string, string];
                  return [String(v), n] as [string, string];
                }}
                labelFormatter={(l: unknown) => String(l ?? "")}
              />
              <Area
                dataKey="distance_km"
                stroke={CHART.SERIES_1}
                fill={CHART.SERIES_1}
                fillOpacity={0.1}
                strokeWidth={1.5}
                dot={false}
                activeDot={activeDot(CHART.SERIES_1)}
                name="distance_km"
                {...anim}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* Pie + Pace trend */}
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard index="02" title="Indoor vs Outdoor" subtitle="Run type breakdown">
          {pieData.length === 0 ? (
            <ChartEmpty height={220} />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="48%"
                  outerRadius={80}
                  innerRadius={44}
                  dataKey="value"
                  nameKey="name"
                  {...pieSliceProps}
                  activeShape={PieActiveShape}
                  {...anim}
                >
                  {pieData.map((d) => <Cell key={d.name} fill={d.color} />)}
                </Pie>
                <Tooltip
                  {...tooltipProps}
                  cursor={false}
                  formatter={(v: unknown, name: unknown) => [`${v} runs`, String(name ?? "")]}
                />
                <Legend {...staticLegendProps} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard index="03" title="Pace Trend" subtitle="Last 40 runs ≥1 km — min/km (faster = higher)">
          {paceTrend.length === 0 ? (
            <ChartEmpty height={220} />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={paceTrend} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="i" {...axisProps} tick={false} />
                <YAxis
                  {...axisProps}
                  axisLine={false}
                  reversed
                  tickFormatter={(v) => fmtPace(v)}
                  width={56}
                />
                <Tooltip
                  {...tooltipProps}
                  formatter={(v: unknown) => [fmtPace(Number(v)), "Pace"]}
                  labelFormatter={(i: unknown) => {
                    const run = paceTrend[Number(i) - 1];
                    return run ? `${run.date} · ${run.dist?.toFixed(2)} km` : "";
                  }}
                />
                <Line
                  dataKey="pace"
                  stroke={CHART.SERIES_1}
                  strokeWidth={1.25}
                  dot={{ r: 2, fill: "var(--background)", stroke: CHART.SERIES_1, strokeWidth: 1 }}
                  activeDot={activeDot(CHART.SERIES_1)}
                  connectNulls
                  {...anim}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Yearly breakdown */}
      {byYear.length > 1 && (
        <ChartCard index="04" title="Distance by Year" subtitle="Total km per calendar year">
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={byYear} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="year" {...axisProps} />
              <YAxis {...axisProps} axisLine={false} tickFormatter={(v) => `${v}km`} width={44} />
              <Tooltip
                {...tooltipProps}
                cursor={barCursor}
                formatter={(v: unknown, name: unknown) => {
                  const n = String(name ?? "");
                  if (n === "distance_km") return [`${Number(v).toFixed(0)} km`, "Distance"] as [string, string];
                  if (n === "runs") return [String(v), "Runs"] as [string, string];
                  return [String(v), n] as [string, string];
                }}
              />
              <Bar dataKey="distance_km" fill={CHART.SERIES_2} maxBarSize={48} name="distance_km" {...anim} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      {/* All runs table */}
      <ChartCard
        index={byYear.length > 1 ? "05" : "04"}
        title="All Runs"
        subtitle={`${allRuns.length} total · select an outdoor run to view its GPS route`}
        expandable={false}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className={`${TH} text-left`}>Date</th>
                <th scope="col" className={`${TH} text-left`}>Type</th>
                <th scope="col" className={`${TH} text-right`}>Distance</th>
                <th scope="col" className={`${TH} text-right`}>Duration</th>
                <th scope="col" className={`${TH} text-right`}>Pace</th>
                <th scope="col" className={`${TH} text-right`}>Speed</th>
                <th scope="col" className={`${TH} text-right`}>HR Avg</th>
                <th scope="col" className={`${TH} text-right`}>Calories</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRuns.map((run) => {
                const isSelected = !!run.route_id && run.route_id === selectedRouteId;
                const clickable = !!(run.is_outdoor && run.route_id);
                return (
                  <tr
                    key={run.date + (run.route_id ?? "")}
                    aria-selected={clickable ? isSelected : undefined}
                    className={`border-b border-border transition-colors ${clickable ? "cursor-pointer" : ""} ${
                      isSelected ? "bg-surface-2" : clickable ? "hover:bg-surface" : ""
                    }`}
                    onClick={() => toggleRoute(run.route_id, run.is_outdoor, isSelected)}
                  >
                    <td className={`${TD} text-foreground`}>
                      {clickable ? (
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${isSelected ? "Hide" : "Show"} GPS route for ${run.date}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRoute(run.route_id, run.is_outdoor, isSelected);
                          }}
                          className={`underline-offset-4 hover:underline ${isSelected ? "underline" : ""}`}
                        >
                          {run.date}
                        </button>
                      ) : (
                        run.date
                      )}
                    </td>
                    <td className="py-2">
                      <Badge variant={run.is_outdoor ? "outline" : "neutral"}>
                        {run.is_outdoor ? <MapIcon aria-hidden className="size-3" /> : <Footprints aria-hidden className="size-3" />}
                        {run.is_outdoor ? "Outdoor" : "Indoor"}
                      </Badge>
                    </td>
                    <td className={`${TD} text-right text-foreground`}>{run.distance_km != null ? `${run.distance_km.toFixed(2)} km` : "—"}</td>
                    <td className={`${TD} text-right text-muted-foreground`}>{run.duration_min != null ? `${Math.round(run.duration_min)} min` : "—"}</td>
                    <td className={`${TD} text-right text-muted-foreground`}>{fmtPace(run.pace_min_per_km)}</td>
                    <td className={`${TD} text-right text-muted-foreground`}>{run.speed_kmh != null ? `${run.speed_kmh.toFixed(1)} km/h` : "—"}</td>
                    <td className={`${TD} text-right text-muted-foreground`}>{run.hr_avg != null ? `${run.hr_avg} bpm` : "—"}</td>
                    <td className={`${TD} text-right text-muted-foreground`}>{run.calories != null ? `${Math.round(run.calories)}` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="micro-cap tabular-nums text-muted-foreground">
              {runsPage * PAGE_SIZE + 1}–{Math.min((runsPage + 1) * PAGE_SIZE, allRuns.length)} of {allRuns.length}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRunsPage((p) => Math.max(0, p - 1))}
                disabled={runsPage === 0}
                className={pagerBtn}
              >
                <ArrowLeft aria-hidden className="size-3.5" /> Prev
              </button>
              <button
                type="button"
                onClick={() => setRunsPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={runsPage >= totalPages - 1}
                className={pagerBtn}
              >
                Next <ArrowRight aria-hidden className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </ChartCard>

      {/* GPS Route viewer — shown when outdoor run selected */}
      {selectedRouteId && (
        <section aria-label="GPS route" className="space-y-4 border border-foreground p-4 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="display-sm text-foreground">GPS Route</h3>
              {selectedRoute && (
                <p className="micro-cap mt-1 tabular-nums text-muted-foreground">
                  {selectedRoute.date}
                  {selectedRoute.distance_km ? ` · ${selectedRoute.distance_km.toFixed(2)} km` : ""}
                  {selectedRoute.duration_min ? ` · ${Math.round(selectedRoute.duration_min)} min` : ""}
                  {selectedRoute.elevation_gain_m ? ` · +${Math.round(selectedRoute.elevation_gain_m)}m elev` : ""}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedRouteId(null)}
              className="micro-cap inline-flex items-center gap-1.5 border border-border px-3 py-1.5 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              Close <X aria-hidden className="size-3.5" />
            </button>
          </div>

          <div className="overflow-hidden border border-border" style={{ height: 320 }}>
            {loadingTrack && (
              <div className="micro-cap flex h-full w-full items-center justify-center bg-surface text-muted-foreground">
                Loading track data…
              </div>
            )}
            {!loadingTrack && trackData !== null && <RouteMapClient points={trackData} />}
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <span className="micro-cap inline-flex items-center gap-2 text-muted-foreground">
              <span aria-hidden className="block size-2.5 border-2 border-foreground bg-background" /> Start
            </span>
            <span className="micro-cap inline-flex items-center gap-2 text-muted-foreground">
              <span aria-hidden className="block size-2.5 bg-foreground" /> Finish
            </span>
          </div>

          {trackData && trackData.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              <ChartCard index="A" title="Elevation" subtitle="Metres above sea level">
                <ResponsiveContainer width="100%" height={150}>
                  <AreaChart data={trackData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis hide />
                    <YAxis {...axisProps} axisLine={false} tickFormatter={(v) => `${Math.round(v)}m`} width={40} />
                    <Tooltip
                      {...tooltipProps}
                      formatter={(v: unknown) => [`${Number(v).toFixed(1)} m`, "Elevation"]}
                    />
                    <Area
                      dataKey="ele"
                      stroke={CHART.SERIES_2}
                      fill={CHART.SERIES_2}
                      fillOpacity={0.12}
                      strokeWidth={1.25}
                      dot={false}
                      activeDot={activeDot(CHART.SERIES_2)}
                      {...anim}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard index="B" title="Speed" subtitle="km/h over route">
                <ResponsiveContainer width="100%" height={150}>
                  <LineChart data={trackData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis hide />
                    <YAxis {...axisProps} axisLine={false} width={32} />
                    <Tooltip
                      {...tooltipProps}
                      formatter={(v: unknown) => [`${Number(v).toFixed(1)} km/h`, "Speed"]}
                    />
                    <Line
                      dataKey="speed_kmh"
                      stroke={CHART.SERIES_1}
                      strokeWidth={1.25}
                      dot={false}
                      activeDot={activeDot(CHART.SERIES_1)}
                      connectNulls
                      {...anim}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
