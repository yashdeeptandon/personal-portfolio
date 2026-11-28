"use client";

import { useState, useEffect, useId } from "react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, BarChart, Bar, CartesianGrid,
} from "recharts";
import { Check } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";
import { ChartEmpty, useChartAnimation, useSeriesToggle } from "@/components/ui/chart-kit";
import type { ECGRecording, ECGWaveform } from "@/types/health";
import { CHART, axisProps, barCursor, gridProps, tooltipProps } from "@/lib/chartTheme";
import { PieActiveShape, pieSliceProps, staticLegendProps } from "./chartBits";

interface Props {
  recordings: ECGRecording[];
}

/**
 * Classification → grayscale step + badge style. Meaning is carried by the
 * label and badge treatment, never by hue.
 */
const ECG_CLASSES: Record<string, { fill: string; badge: BadgeVariant }> = {
  "Sinus Rhythm": { fill: CHART.SERIES_1, badge: "success" },
  "Atrial Fibrillation": { fill: CHART.SERIES_2, badge: "destructive" },
  "High Heart Rate": { fill: CHART.SERIES_3, badge: "warning" },
  "Low Heart Rate": { fill: CHART.SERIES_4, badge: "warning" },
  "Inconclusive": { fill: CHART.SERIES_5, badge: "neutral" },
};

function classFill(cls: string) {
  return ECG_CLASSES[cls]?.fill ?? CHART.SERIES_3;
}
function classBadge(cls: string): BadgeVariant {
  return ECG_CLASSES[cls]?.badge ?? "neutral";
}

const TH = "micro-cap pb-3 font-normal text-muted-foreground";
const TD = "py-2.5 font-mono text-xs tabular-nums";
const RANGE_CLS = "flex-1 accent-foreground";

export default function ECGTab({ recordings }: Props) {
  const anim = useChartAnimation();
  const s = useSeriesToggle();
  const selectId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(recordings[0]?.id ?? null);
  const [waveform, setWaveform] = useState<ECGWaveform | null>(null);
  const [loadingWave, setLoadingWave] = useState(false);
  const [zoomStart, setZoomStart] = useState(0);
  const [zoomSeconds, setZoomSeconds] = useState(10);

  const selected = recordings.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId) return;
    const rec = recordings.find((r) => r.id === selectedId);
    if (!rec?.has_waveform) { setWaveform(null); return; }
    setLoadingWave(true);
    setWaveform(null);
    setZoomStart(0);
    fetch(`/api/health/ecg-waveforms/${selectedId}`)
      .then<ECGWaveform>((r) => r.json())
      .then((d) => setWaveform(d))
      .catch(() => setWaveform(null))
      .finally(() => setLoadingWave(false));
  }, [selectedId, recordings]);

  // Classification pie
  const classCounts = recordings.reduce<Record<string, number>>((acc, r) => {
    acc[r.classification] = (acc[r.classification] ?? 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(classCounts).map(([name, value]) => ({ name, value, color: classFill(name) }));

  // Timeline bar — recordings per month
  const monthCounts = recordings.reduce<Record<string, Record<string, number>>>((acc, r) => {
    const month = r.date.slice(0, 7);
    acc[month] = acc[month] ?? {};
    acc[month][r.classification] = (acc[month][r.classification] ?? 0) + 1;
    return acc;
  }, {});
  const timelineData = Object.entries(monthCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, classes]) => ({ month, ...classes }));
  const timelineClasses = Object.keys(ECG_CLASSES).filter((cls) => classCounts[cls]);

  // Waveform windowing
  const sampleRate = waveform?.sample_rate_hz ?? 128;
  const windowSamples = zoomSeconds * sampleRate;
  const startSample = Math.floor(zoomStart * sampleRate);
  const waveSlice = waveform?.voltage_uv.slice(startSample, startSample + windowSamples) ?? [];
  const waveChartData = waveSlice.map((v, i) => ({ t: ((startSample + i) / sampleRate).toFixed(2), v }));
  const maxStart = waveform ? Math.max(0, waveform.voltage_uv.length / sampleRate - zoomSeconds) : 0;

  return (
    <div className="space-y-4">
      {/* Classification charts */}
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard index="01" title="ECG Classifications" subtitle={`${recordings.length} total recordings`}>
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
                  innerRadius={40}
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
                  formatter={(v: unknown, name: unknown) => {
                    const n = Number(v);
                    return [`${n} recording${n !== 1 ? "s" : ""}`, String(name)];
                  }}
                />
                <Legend {...staticLegendProps} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard index="02" title="Recordings Over Time" subtitle="Monthly ECG recording count by classification">
          {timelineData.length === 0 ? (
            <ChartEmpty height={220} />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={timelineData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} axisLine={false} width={24} allowDecimals={false} />
                <Tooltip {...tooltipProps} cursor={barCursor} />
                {timelineClasses.length > 1 && <Legend {...s.legendProps} iconType="square" />}
                {timelineClasses.map((cls) => (
                  <Bar
                    key={cls}
                    dataKey={cls}
                    stackId="a"
                    fill={classFill(cls)}
                    stroke={CHART.BACKGROUND}
                    strokeWidth={0.5}
                    hide={s.isHidden(cls)}
                    fillOpacity={s.opacity(cls)}
                    {...anim}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Waveform viewer */}
      <ChartCard
        index="03"
        title="Waveform"
        subtitle="Single-lead trace · ECG paper grid"
        expandable={false}
      >
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <label htmlFor={selectId} className="micro-cap shrink-0 text-muted-foreground">
            Recording
          </label>
          <select
            id={selectId}
            value={selectedId ?? ""}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-11 flex-1 border border-border bg-background px-3 font-mono text-xs text-foreground transition-colors hover:border-foreground/40 focus-visible:border-foreground focus-visible:outline-none"
          >
            {recordings.map((r, i) => (
              <option key={`${r.id}_${i}`} value={r.id}>
                {r.date} — {r.classification}{r.has_waveform ? "" : " (no waveform)"}
              </option>
            ))}
          </select>
        </div>

        {selected && (
          <dl className="hairline-grid mb-5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1">
            {[
              {
                label: "Classification",
                value: <Badge variant={classBadge(selected.classification)}>{selected.classification}</Badge>,
              },
              { label: "Date", value: new Date(selected.date + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) },
              { label: "Duration", value: selected.duration_sec ? `${selected.duration_sec.toFixed(0)}s` : "—" },
              { label: "Sample Rate", value: `${selected.sample_rate_hz} Hz` },
              { label: "Symptoms", value: selected.symptoms || "None" },
            ].map(({ label, value }) => (
              <div key={label} className="px-3 py-3">
                <dt className="micro-cap text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-mono text-xs tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {loadingWave && <ChartEmpty height={200} label="Loading waveform…" />}

        {!loadingWave && !selected?.has_waveform && (
          <ChartEmpty height={200} label="No waveform data for this recording" />
        )}

        {!loadingWave && waveform && waveChartData.length > 0 && (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={waveChartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                {/* ECG paper: hairline grid in both directions */}
                <CartesianGrid {...gridProps} vertical />
                <XAxis
                  dataKey="t"
                  {...axisProps}
                  tickFormatter={(v) => `${v}s`}
                  interval={Math.floor(waveChartData.length / 6)}
                />
                <YAxis
                  {...axisProps}
                  axisLine={false}
                  width={52}
                  tickFormatter={(v) => `${v.toFixed(0)}μV`}
                />
                <Tooltip
                  {...tooltipProps}
                  labelFormatter={(l: unknown) => `${l}s`}
                  formatter={(v: unknown) => [`${Number(v).toFixed(1)} μV`, "Voltage"]}
                />
                <Line
                  dataKey="v"
                  stroke={CHART.HIGHLIGHT}
                  strokeWidth={1.25}
                  dot={false}
                  activeDot={{ r: 2.5, fill: CHART.BACKGROUND, stroke: CHART.HIGHLIGHT, strokeWidth: 1.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>

            {/* Zoom / seek controls */}
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              <div className="flex items-center gap-3">
                <label htmlFor={`${selectId}-pos`} className="micro-cap w-20 shrink-0 text-muted-foreground">Position</label>
                <input
                  id={`${selectId}-pos`}
                  type="range"
                  min={0}
                  max={maxStart}
                  step={0.5}
                  value={zoomStart}
                  onChange={(e) => setZoomStart(Number(e.target.value))}
                  className={RANGE_CLS}
                />
                <span className="micro-cap w-16 text-right tabular-nums text-foreground">{zoomStart.toFixed(1)}s</span>
              </div>
              <div className="flex items-center gap-3">
                <label htmlFor={`${selectId}-win`} className="micro-cap w-20 shrink-0 text-muted-foreground">Window</label>
                <input
                  id={`${selectId}-win`}
                  type="range"
                  min={2}
                  max={Math.min(30, Math.floor(waveform.voltage_uv.length / sampleRate))}
                  step={1}
                  value={zoomSeconds}
                  onChange={(e) => setZoomSeconds(Number(e.target.value))}
                  className={RANGE_CLS}
                />
                <span className="micro-cap w-16 text-right tabular-nums text-foreground">{zoomSeconds}s</span>
              </div>
            </div>
          </>
        )}
      </ChartCard>

      {/* ECG metadata table */}
      <ChartCard index="04" title="ECG Recordings" subtitle="All Apple Watch ECG records — select a row to view its waveform" expandable={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className={`${TH} text-left`}>Date</th>
                <th scope="col" className={`${TH} text-left`}>Classification</th>
                <th scope="col" className={`${TH} text-right`}>Duration</th>
                <th scope="col" className={`${TH} text-left pl-4`}>Symptoms</th>
                <th scope="col" className={`${TH} text-right`}>Waveform</th>
              </tr>
            </thead>
            <tbody>
              {recordings.map((r, i) => {
                const isSelected = r.id === selectedId;
                return (
                  <tr
                    key={`${r.id}_${i}`}
                    aria-selected={isSelected}
                    className={`cursor-pointer border-b border-border transition-colors ${isSelected ? "bg-surface-2" : "hover:bg-surface"}`}
                    onClick={() => setSelectedId(r.id)}
                  >
                    <td className={`${TD} text-foreground`}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={`View waveform for ${r.date}, ${r.classification}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(r.id);
                        }}
                        className={`underline-offset-4 hover:underline ${isSelected ? "underline" : ""}`}
                      >
                        {r.date}
                      </button>
                    </td>
                    <td className="py-2">
                      <Badge variant={classBadge(r.classification)}>{r.classification}</Badge>
                    </td>
                    <td className={`${TD} text-right text-muted-foreground`}>{r.duration_sec ? `${r.duration_sec.toFixed(0)}s` : "—"}</td>
                    <td className={`${TD} pl-4 text-muted-foreground`}>{r.symptoms || "—"}</td>
                    <td className={`${TD} text-right text-foreground`}>
                      {r.has_waveform ? (
                        <Check aria-label="Has waveform" className="ml-auto size-3.5" />
                      ) : (
                        <span aria-label="No waveform">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
