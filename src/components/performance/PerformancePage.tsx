"use client";

import { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutGrid, Footprints, Heart, TrendingUp, Route, Activity } from "lucide-react";
import { useHealthData } from "@/hooks/useHealthData";
import Navigation from "@/components/Navigation";
import { buildCrumbs } from "@/lib/breadcrumbs";
import Footer from "@/components/Footer";
import StatusMessage, { LiveDot } from "@/components/ui/StatusMessage";
import { TabBar, TabPanel, PageHeader, type TabDef } from "./TabBar";
import {
  DEFAULT_FILTERS,
  computeDateRange,
  computeAutoGranularity,
  applyDateFilter,
  aggregateActivity,
  toWeeklyRings,
  toMonthlyRings,
  type FilterState,
} from "@/lib/filterUtils";
import FilterBar from "./FilterBar";
import VitalsLoading from "./VitalsLoading";

// Overview tab components
import KPIRow from "./KPIRow";
import ActivityTrendsChart from "./ActivityTrendsChart";
import WorkoutConsistencyChart from "./WorkoutConsistencyChart";
import HRZoneChart from "./HRZoneChart";
import HeartMetricsChart from "./HeartMetricsChart";
import RecoveryScoreChart from "./RecoveryScoreChart";
import InsightsPanel from "./InsightsPanel";

// Activity tab
import DailyStepsChart from "./DailyStepsChart";
import StackedCaloriesChart from "./StackedCaloriesChart";
import ExerciseTimeChart from "./ExerciseTimeChart";
import WorkoutHeatmap from "./WorkoutHeatmap";
import DayClassificationPie from "./DayClassificationPie";
import ActivityRingsChart from "./ActivityRingsChart";

// Heart tab
import FullHRChart from "./FullHRChart";
import SpO2Chart from "./SpO2Chart";

// Performance tab
import VO2MaxChart from "./VO2MaxChart";
import TrainingLoadChart from "./TrainingLoadChart";
import WorkoutTypesChart from "./WorkoutTypesChart";
import PersonalBestsTable from "./PersonalBestsTable";
import MonthlyWorkoutTable from "./MonthlyWorkoutTable";

// Running + ECG tabs
import RunningTab from "./RunningTab";
import ECGTab from "./ECGTab";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

const TABS = ["Overview", "Activity", "Heart", "Performance", "Running", "ECG"] as const;
export type Tab = typeof TABS[number];

const TAB_ICONS = {
  Overview: LayoutGrid,
  Activity: Footprints,
  Heart: Heart,
  Performance: TrendingUp,
  Running: Route,
  ECG: Activity,
} as const;

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } },
};

const tabContent = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
};

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export default function PerformancePage() {
  const {
    kpis, weeklyTrends, monthlySummary, hrZones, workoutTypes,
    dailyActivity, dailyHeart, vo2max, trainingLoad, workoutsDetail,
    workoutCalendar, activityRings, routes, ecgRecordings, runningAnalytics,
    isLoading, error, meta,
  } = useHealthData();

  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  // ── Compute effective date range ─────────────────────────────────────────
  const { from: effectiveFrom, to: effectiveTo } = useMemo(
    () =>
      computeDateRange(
        filters.timeWindow,
        meta?.data_to ?? new Date().toISOString().slice(0, 10),
        filters.customFrom,
        filters.customTo
      ),
    [filters.timeWindow, filters.customFrom, filters.customTo, meta]
  );

  // ── Compute effective granularity ────────────────────────────────────────
  const effectiveGranularity = useMemo<"daily" | "weekly" | "monthly">(() => {
    if (filters.granularity !== "auto") return filters.granularity as "daily" | "weekly" | "monthly";
    return computeAutoGranularity(effectiveFrom, effectiveTo);
  }, [filters.granularity, effectiveFrom, effectiveTo]);

  // ── Date filter helper ───────────────────────────────────────────────────
  const filterDate = useCallback(
    <T extends { date: string }>(arr: T[]) => applyDateFilter(arr, effectiveFrom, effectiveTo),
    [effectiveFrom, effectiveTo]
  );

  // ── Filtered slices ──────────────────────────────────────────────────────
  const filteredDailyActivity = useMemo(
    () => filterDate(dailyActivity),
    [dailyActivity, filterDate]
  );

  const filteredDailyHeart = useMemo(
    () => filterDate(dailyHeart),
    [dailyHeart, filterDate]
  );

  const filteredActivityRings = useMemo(
    () => filterDate(activityRings),
    [activityRings, filterDate]
  );

  const filteredWeeklyTrends = useMemo(
    () =>
      weeklyTrends.filter(
        (w) =>
          (!effectiveFrom || w.week_start >= effectiveFrom) &&
          (!effectiveTo || w.week_start <= effectiveTo)
      ),
    [weeklyTrends, effectiveFrom, effectiveTo]
  );

  const filteredTrainingLoad = useMemo(
    () =>
      trainingLoad.filter(
        (w) =>
          (!effectiveFrom || w.week >= effectiveFrom) &&
          (!effectiveTo || w.week <= effectiveTo)
      ),
    [trainingLoad, effectiveFrom, effectiveTo]
  );

  // ── Aggregated activity data (for step/cal/exercise charts) ─────────────
  const aggregatedActivity = useMemo(
    () => aggregateActivity(filteredDailyActivity, effectiveGranularity),
    [filteredDailyActivity, effectiveGranularity]
  );

  // ── Aggregated rings ─────────────────────────────────────────────────────
  const aggregatedRings = useMemo(() => {
    if (effectiveGranularity === "monthly") return toMonthlyRings(filteredActivityRings);
    return toWeeklyRings(filteredActivityRings);
  }, [filteredActivityRings, effectiveGranularity]);

  // ── Route filters ────────────────────────────────────────────────────────
  const filteredRoutes = useMemo(() => {
    let r = routes;
    if (filters.routeYear !== null)
      r = r.filter((x) => x.date.startsWith(String(filters.routeYear)));
    r = r.filter(
      (x) =>
        (x.distance_km ?? 0) >= filters.routeMinKm &&
        (x.distance_km ?? 0) <= filters.routeMaxKm
    );
    return r;
  }, [routes, filters.routeYear, filters.routeMinKm, filters.routeMaxKm]);

  // ── ECG filter ───────────────────────────────────────────────────────────
  const filteredECG = useMemo(() => {
    if (filters.ecgClassifications.length === 0) return ecgRecordings;
    return ecgRecordings.filter((e) =>
      filters.ecgClassifications.includes(e.classification)
    );
  }, [ecgRecordings, filters.ecgClassifications]);

  // ── Derived metadata for FilterBar ──────────────────────────────────────
  const routeYears = useMemo(
    () =>
      [...new Set(routes.map((r) => Number(r.date.slice(0, 4))))].sort(
        (a, b) => b - a
      ),
    [routes]
  );

  const ecgClasses = useMemo(
    () => [...new Set(ecgRecordings.map((e) => e.classification))].sort(),
    [ecgRecordings]
  );

  const heatmapYears = useMemo(
    () =>
      [...new Set(workoutCalendar.map((d) => d.year))].sort((a, b) => b - a),
    [workoutCalendar]
  );

  const recordCount = useMemo(() => {
    if (activeTab === "Activity" || activeTab === "Overview")
      return filteredDailyActivity.length;
    if (activeTab === "Heart") return filteredDailyHeart.length;
    if (activeTab === "Performance") return filteredTrainingLoad.length;
    if (activeTab === "Running") return runningAnalytics?.totals?.total_runs ?? filteredRoutes.length;
    if (activeTab === "ECG") return filteredECG.length;
    return filteredDailyActivity.length;
  }, [activeTab, filteredDailyActivity, filteredDailyHeart, filteredTrainingLoad, filteredRoutes, filteredECG, runningAnalytics]);

  const tabs: TabDef<Tab>[] = TABS.map((t) => ({
    id: t,
    label: t,
    icon: TAB_ICONS[t],
    count:
      t === "Running"
        ? runningAnalytics?.totals?.total_runs ?? filteredRoutes.length
        : t === "ECG" && ecgRecordings.length > 0
        ? filteredECG.length
        : undefined,
  }));

  return (
    <>
      <Navigation variant="page" />
      <main id="main" className="relative min-h-screen pt-28 pb-24 md:pt-32">
        <div className="container-x">
          <PageHeader
            code="VTL"
            crumbs={buildCrumbs("/vitals")}
            eyebrow="Personal analytics"
            title="Vitals"
            subtitle="Apple Health data — steps, heart rate, VO₂ Max, GPS routes, training load, and recovery metrics."
            aside={
              meta && (
                <LiveDot
                  label={`Updated ${new Date(meta.generated_at).toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                  })}`}
                />
              )
            }
          />

          {isLoading && <VitalsLoading />}

          {error && (
            <StatusMessage kind="error" title="Health data unavailable">
              <p>{error}</p>
              <p className="caption mt-1 opacity-80">Run the Python export script to generate JSON data.</p>
            </StatusMessage>
          )}

          {!isLoading && !error && kpis && (
            <>
              {/* KPI row — always visible */}
              <motion.div variants={itemVariants} initial="hidden" animate="visible" className="mb-10">
                <KPIRow kpis={kpis} />
              </motion.div>

              <TabBar
                tabs={tabs}
                active={activeTab}
                onChange={setActiveTab}
                idPrefix="vitals"
                ariaLabel="Vitals sections"
                layoutId="vitals-tab-indicator"
              />

              {/* Filter bar */}
              <FilterBar
                filters={filters}
                setFilters={setFilters}
                activeTab={activeTab}
                dataTo={meta?.data_to ?? ""}
                recordCount={recordCount}
                workoutTypes={workoutTypes}
                routeYears={routeYears}
                ecgClasses={ecgClasses}
                heatmapYears={heatmapYears}
              />

              {/* Active filter summary */}
              {(effectiveFrom || effectiveTo) && (
                <p className="micro-cap mb-4 tabular-nums text-muted-foreground" aria-live="polite">
                  <span className="text-foreground">Showing</span>{" "}
                  {effectiveFrom && effectiveTo
                    ? `${effectiveFrom} → ${effectiveTo}`
                    : effectiveFrom
                    ? `from ${effectiveFrom}`
                    : `up to ${effectiveTo}`}
                  {" "}· {effectiveGranularity} granularity
                </p>
              )}

              {/* Tab content */}
              <TabPanel idPrefix="vitals" active={activeTab}>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    variants={tabContent}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                  >
                    {activeTab === "Overview" && (
                      <div className="space-y-4">
                        <ActivityTrendsChart index="01" data={filteredWeeklyTrends} />
                        <div className="grid gap-4 md:grid-cols-2">
                          <WorkoutConsistencyChart index="02" data={monthlySummary} />
                          <HRZoneChart index="03" data={hrZones} />
                        </div>
                        <HeartMetricsChart index="04" data={filteredWeeklyTrends} />
                        <div className="grid gap-4 md:grid-cols-2">
                          <RecoveryScoreChart index="05" data={filteredWeeklyTrends} />
                          <WorkoutTypesChart index="06" data={workoutTypes} />
                        </div>
                        <InsightsPanel index="07" kpis={kpis} />
                      </div>
                    )}

                    {activeTab === "Activity" && (
                      <div className="space-y-4">
                        <DailyStepsChart
                          index="01"
                          data={aggregatedActivity}
                          granularity={effectiveGranularity}
                          stepThreshold={filters.stepThreshold}
                        />
                        <div className="grid gap-4 md:grid-cols-2">
                          <StackedCaloriesChart
                            index="02"
                            data={aggregatedActivity}
                            granularity={effectiveGranularity}
                          />
                          <ExerciseTimeChart
                            index="03"
                            data={aggregatedActivity}
                            granularity={effectiveGranularity}
                          />
                        </div>
                        <WorkoutHeatmap
                          data={workoutCalendar}
                          year={filters.heatmapYear}
                        />
                        <div className="grid gap-4 md:grid-cols-2">
                          <DayClassificationPie
                            index="04"
                            data={filteredDailyActivity}
                            stepThreshold={filters.stepThreshold}
                          />
                          <ActivityRingsChart index="05" data={aggregatedRings} granularity={effectiveGranularity} />
                        </div>
                      </div>
                    )}

                    {activeTab === "Heart" && (
                      <div className="space-y-4">
                        <FullHRChart
                          index="01"
                          data={filteredDailyHeart}
                          granularity={effectiveGranularity}
                          metrics={filters.heartMetrics}
                        />
                        {filters.heartMetrics.spo2 && (
                          <SpO2Chart index="02" data={filteredDailyHeart} granularity={effectiveGranularity} />
                        )}
                        <HeartMetricsChart index="03" data={filteredWeeklyTrends} />
                        <div className="grid gap-4 md:grid-cols-2">
                          <RecoveryScoreChart index="04" data={filteredWeeklyTrends} />
                          <HRZoneChart index="05" data={hrZones} />
                        </div>
                      </div>
                    )}

                    {activeTab === "Performance" && (
                      <div className="space-y-4">
                        <VO2MaxChart index="01" data={vo2max} />
                        <TrainingLoadChart index="02" data={filteredTrainingLoad} />
                        <div className="grid gap-4 md:grid-cols-2">
                          <WorkoutTypesChart index="03" data={workoutTypes} />
                          <PersonalBestsTable index="04" data={workoutsDetail} />
                        </div>
                        <MonthlyWorkoutTable index="05" data={workoutsDetail} />
                      </div>
                    )}

                    {activeTab === "Running" && (
                      <RunningTab analytics={runningAnalytics} routes={routes} />
                    )}

                    {activeTab === "ECG" && (
                      filteredECG.length > 0
                        ? <ECGTab recordings={filteredECG} />
                        : (
                          <div className="border border-dashed border-border p-12 text-center">
                            <p className="micro-cap text-foreground">No ECG recordings match current filters</p>
                            <p className="caption mt-2 text-muted-foreground">
                              {ecgRecordings.length > 0
                                ? "Adjust classification filter above."
                                : "Run parse_ecg.py to generate ECG Parquet files."}
                            </p>
                          </div>
                        )
                    )}
                  </motion.div>
                </AnimatePresence>
              </TabPanel>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
