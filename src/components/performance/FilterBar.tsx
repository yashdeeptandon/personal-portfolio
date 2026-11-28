"use client";

import { type Dispatch, type SetStateAction } from "react";
import { Segmented } from "@/components/ui/chart-kit";
import type { FilterState, TimeWindow, Granularity } from "@/lib/filterUtils";
import type { WorkoutType } from "@/types/health";

type Tab = "Overview" | "Activity" | "Heart" | "Performance" | "Running" | "ECG";

interface Props {
  filters: FilterState;
  setFilters: Dispatch<SetStateAction<FilterState>>;
  activeTab: Tab;
  dataTo: string;
  recordCount: number;
  workoutTypes: WorkoutType[];
  routeYears: number[];
  ecgClasses: string[];
  heatmapYears: number[];
}

const WINDOWS: { label: string; value: TimeWindow }[] = [
  { label: "30d", value: "30d" },
  { label: "90d", value: "90d" },
  { label: "6m", value: "6m" },
  { label: "1y", value: "1y" },
  { label: "2y", value: "2y" },
  { label: "All time", value: "all" },
  { label: "Custom", value: "custom" },
];

const GRAN_OPTIONS: { label: string; value: Granularity }[] = [
  { label: "Auto", value: "auto" },
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
];

/** Hairline input — mono, tabular, sharp. */
const INPUT_CLS =
  "h-8 border border-border bg-background px-2 font-mono text-xs tabular-nums text-foreground transition-colors placeholder:text-ink-mute hover:border-foreground/40 focus-visible:border-foreground focus-visible:outline-none scheme-light dark:scheme-dark";

/** Multi-select toggle in the same hairline style as Segmented. */
function ToggleChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`micro-cap whitespace-nowrap border px-3 py-1 transition-colors duration-200 ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Row({ label, children, first = false }: { label: string; children: React.ReactNode; first?: boolean }) {
  return (
    <div
      className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 ${first ? "" : "border-t border-border"}`}
    >
      <span className="micro-cap w-28 shrink-0 text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** Segmented control that scrolls horizontally rather than overflowing narrow screens. */
function Scroll({ children }: { children: React.ReactNode }) {
  return <div className="max-w-full overflow-x-auto">{children}</div>;
}

export default function FilterBar({
  filters,
  setFilters,
  activeTab,
  dataTo,
  recordCount,
  workoutTypes,
  routeYears,
  ecgClasses,
  heatmapYears,
}: Props) {
  const set = <K extends keyof FilterState>(k: K, v: FilterState[K]) =>
    setFilters((f) => ({ ...f, [k]: v }));

  const toggleArr = <T,>(key: keyof FilterState, val: T) => {
    const current = filters[key] as T[];
    const next = current.includes(val)
      ? current.filter((x) => x !== val)
      : [...current, val];
    set(key, next as FilterState[typeof key]);
  };

  const showGranularity = activeTab === "Activity" || activeTab === "Heart";

  return (
    <div className="mb-6 border border-border bg-background" role="group" aria-label="Data filters">
      {/* ── Row 1: Global time range ─────────────────────────────── */}
      <Row label="Range" first>
        <Scroll>
          <Segmented
            ariaLabel="Time range"
            options={WINDOWS}
            value={filters.timeWindow}
            onChange={(v) => set("timeWindow", v)}
          />
        </Scroll>

        {filters.timeWindow === "custom" && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="From date"
              value={filters.customFrom}
              max={filters.customTo || dataTo}
              onChange={(e) => set("customFrom", e.target.value)}
              className={INPUT_CLS}
            />
            <span aria-hidden className="micro-cap text-muted-foreground">→</span>
            <input
              type="date"
              aria-label="To date"
              value={filters.customTo}
              max={dataTo}
              onChange={(e) => set("customTo", e.target.value)}
              className={INPUT_CLS}
            />
          </div>
        )}

        <div className="flex items-center gap-4 sm:ml-auto">
          <span className="micro-cap text-muted-foreground" aria-live="polite">
            <span className="text-foreground tabular-nums">{recordCount.toLocaleString()}</span> records
          </span>
          <button
            type="button"
            onClick={() => setFilters((f) => ({
              ...f,
              timeWindow: "all",
              customFrom: "",
              customTo: "",
            }))}
            className="micro-cap text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            Reset
          </button>
        </div>
      </Row>

      {/* ── Row 2: Granularity (Activity / Heart) ────────────────── */}
      {showGranularity && (
        <Row label="View">
          <Scroll>
            <Segmented
              ariaLabel="Granularity"
              options={GRAN_OPTIONS}
              value={filters.granularity}
              onChange={(v) => set("granularity", v)}
            />
          </Scroll>
        </Row>
      )}

      {/* ── Activity tab filters ──────────────────────────────────── */}
      {activeTab === "Activity" && (
        <Row label="Step goal">
          <input
            type="number"
            aria-label="Step goal"
            value={filters.stepThreshold}
            min={0}
            step={500}
            onChange={(e) => set("stepThreshold", Number(e.target.value))}
            className={`${INPUT_CLS} w-24`}
          />
          {heatmapYears.length > 0 && (
            <>
              <span className="micro-cap ml-2 text-muted-foreground">Heatmap year</span>
              <Scroll>
                <Segmented
                  ariaLabel="Heatmap year"
                  options={heatmapYears.map((y) => ({ label: String(y), value: String(y) }))}
                  value={String(filters.heatmapYear)}
                  onChange={(v) => set("heatmapYear", Number(v))}
                />
              </Scroll>
            </>
          )}
        </Row>
      )}

      {/* ── Heart tab filters ─────────────────────────────────────── */}
      {activeTab === "Heart" && (
        <Row label="Show">
          {(
            [
              ["avg", "HR Avg"],
              ["max", "HR Max"],
              ["resting", "Resting HR"],
              ["hrv", "HRV"],
              ["spo2", "SpO₂"],
            ] as const
          ).map(([key, label]) => (
            <ToggleChip
              key={key}
              active={filters.heartMetrics[key]}
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  heartMetrics: {
                    ...f.heartMetrics,
                    [key]: !f.heartMetrics[key],
                  },
                }))
              }
            >
              {label}
            </ToggleChip>
          ))}
        </Row>
      )}

      {/* ── Performance tab filters ───────────────────────────────── */}
      {activeTab === "Performance" && workoutTypes.length > 0 && (
        <Row label="Workout types">
          <ToggleChip
            active={filters.workoutTypeFilter.length === 0}
            onClick={() => set("workoutTypeFilter", [])}
          >
            All
          </ToggleChip>
          {workoutTypes.slice(0, 10).map((t) => (
            <ToggleChip
              key={t.type}
              active={filters.workoutTypeFilter.includes(t.type)}
              onClick={() => toggleArr("workoutTypeFilter", t.type)}
            >
              {t.type}
            </ToggleChip>
          ))}
        </Row>
      )}

      {/* ── Running tab filters ────────────────────────────────────── */}
      {activeTab === "Running" && (
        <Row label="Distance">
          <input
            type="number"
            aria-label="Minimum distance (km)"
            value={filters.routeMinKm}
            min={0}
            onChange={(e) => set("routeMinKm", Number(e.target.value))}
            className={`${INPUT_CLS} w-20`}
            placeholder="min"
          />
          <span aria-hidden className="micro-cap text-muted-foreground">–</span>
          <input
            type="number"
            aria-label="Maximum distance (km)"
            value={filters.routeMaxKm === 9999 ? "" : filters.routeMaxKm}
            min={0}
            onChange={(e) =>
              set("routeMaxKm", e.target.value ? Number(e.target.value) : 9999)
            }
            className={`${INPUT_CLS} w-20`}
            placeholder="max"
          />
          <span className="micro-cap text-muted-foreground">km</span>

          {routeYears.length > 1 && (
            <>
              <span className="micro-cap ml-2 text-muted-foreground">Year</span>
              <Scroll>
                <Segmented
                  ariaLabel="Route year"
                  options={[
                    { label: "All", value: "all" },
                    ...routeYears.map((y) => ({ label: String(y), value: String(y) })),
                  ]}
                  value={filters.routeYear === null ? "all" : String(filters.routeYear)}
                  onChange={(v) => set("routeYear", v === "all" ? null : Number(v))}
                />
              </Scroll>
            </>
          )}
        </Row>
      )}

      {/* ── ECG tab filters ───────────────────────────────────────── */}
      {activeTab === "ECG" && ecgClasses.length > 0 && (
        <Row label="Classification">
          <ToggleChip
            active={filters.ecgClassifications.length === 0}
            onClick={() => set("ecgClassifications", [])}
          >
            All
          </ToggleChip>
          {ecgClasses.map((c) => (
            <ToggleChip
              key={c}
              active={filters.ecgClassifications.includes(c)}
              onClick={() => toggleArr("ecgClassifications", c)}
            >
              {c}
            </ToggleChip>
          ))}
        </Row>
      )}
    </div>
  );
}
