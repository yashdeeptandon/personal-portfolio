"use client";

import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutGrid, ListOrdered, CalendarDays, Wrench, Code, Zap, Target, RefreshCw } from "lucide-react";
import { useTechPerformanceData } from "@/hooks/useTechPerformanceData";
import { timeAgo } from "@/lib/tech-performance/timeAgo";
import Navigation from "@/components/Navigation";
import { buildCrumbs } from "@/lib/breadcrumbs";
import Footer from "@/components/Footer";
import StatusMessage, { LiveDot } from "@/components/ui/StatusMessage";
import { TabBar, TabPanel, PageHeader, type TabDef } from "@/components/performance/TabBar";
import type { TechPeriod } from "@/lib/tech-performance/period";
import OverviewSection from "./OverviewSection";
import EngineeringOutputSection from "./EngineeringOutputSection";
import ConsistencyHeatmap from "./ConsistencyHeatmap";
import SkillSignals from "./SkillSignals";
import ActivityTimeline from "./ActivityTimeline";
import GoalsSection from "./GoalsSection";
import EngineeringSignals from "./EngineeringSignals";
import NarrativeSummary from "./NarrativeSummary";
import DevMetricsLoading from "./DevMetricsLoading";
import CodingProfile from "./CodingProfile";
import ContributionHistory from "./ContributionHistory";
import LibrariesInUse from "./LibrariesInUse";
import WakaTimeGoals from "./WakaTimeGoals";

const TABS = ["Overview", "Activity", "Consistency", "Output", "Skills", "Impact", "Goals"] as const;
export type Tab = (typeof TABS)[number];

const TAB_ICONS = {
  Overview: LayoutGrid,
  Activity: ListOrdered,
  Consistency: CalendarDays,
  Output: Wrench,
  Skills: Code,
  Impact: Zap,
  Goals: Target,
} as const;

const cubicEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: cubicEase } },
};

const tabContent = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: cubicEase } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
};

function RefreshButton({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);

  const trigger = useCallback(async () => {
    setBusy(true);
    try {
      await fetch("/api/admin/tech-performance/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      // Upstream fetches happen async server-side — give them a moment
      // before re-reading, rather than immediately showing stale data again.
      setTimeout(onDone, 2000);
    } finally {
      setBusy(false);
    }
  }, [onDone]);

  return (
    <button
      type="button"
      onClick={trigger}
      disabled={busy}
      aria-busy={busy}
      className="micro-cap inline-flex items-center gap-2 border border-border px-3 py-1.5 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground disabled:opacity-50"
    >
      <RefreshCw aria-hidden className={`size-3.5 ${busy ? "animate-spin" : ""}`} />
      {busy ? "Refreshing…" : "Refresh now"}
    </button>
  );
}

export default function TechPerformancePage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";

  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [period, setPeriod] = useState<TechPeriod>("30d");

  const {
    overview,
    github,
    engineeringOutput,
    consistency,
    skills,
    signals,
    wakatime,
    status,
    isLoading,
    error,
    refresh,
  } = useTechPerformanceData(period);

  const mostRecentSync = status?.providers
    .filter((p) => p.status === "ok" && p.fetchedAt)
    .map((p) => p.fetchedAt as string)
    .sort()
    .pop();

  const anyConfigured = status?.providers.some((p) => p.configured);

  const tabs: TabDef<Tab>[] = TABS.map((t) => ({ id: t, label: t, icon: TAB_ICONS[t] }));

  return (
    <>
      <Navigation variant="page" />
      <main id="main" className="relative min-h-screen pt-28 pb-24 md:pt-32">
        <div className="container-x">
          <PageHeader
            code="DEV"
            crumbs={buildCrumbs("/dev-metrics")}
            eyebrow="Developer analytics"
            title="Dev Metrics"
            subtitle="Real coding activity, sourced live from GitHub and WakaTime — not a static skills list."
            aside={
              (isAdmin || mostRecentSync) && (
                <>
                  {isAdmin && <RefreshButton onDone={refresh} />}
                  {mostRecentSync && <LiveDot label={`Synced ${timeAgo(mostRecentSync)}`} />}
                </>
              )
            }
          />

          {isLoading && <DevMetricsLoading />}

          {error && !isLoading && (
            <StatusMessage kind="error" title="Tech performance data unavailable">
              {error}
            </StatusMessage>
          )}

          {!isLoading && !error && anyConfigured === false && (
            <StatusMessage kind="info" title="No providers connected yet">
              Set GITHUB_TOKEN and GITHUB_USERNAME (and later WAKATIME_API_KEY) to start syncing data.
            </StatusMessage>
          )}

          {!isLoading && !error && overview && engineeringOutput && (
            <>
              <TabBar
                tabs={tabs}
                active={activeTab}
                onChange={setActiveTab}
                idPrefix="dev"
                ariaLabel="Dev metrics sections"
                layoutId="dev-tab-indicator"
              />

              <TabPanel idPrefix="dev" active={activeTab}>
                <AnimatePresence mode="wait">
                  <motion.div key={activeTab} variants={tabContent} initial="hidden" animate="visible" exit="exit">
                    {activeTab === "Overview" && (
                      <motion.div variants={itemVariants} initial="hidden" animate="visible" className="space-y-4">
                        <OverviewSection overview={overview} period={period} onPeriodChange={setPeriod} />
                        <CodingProfile
                          summary={wakatime?.summary}
                          totalReviews={github?.contributions?.totalReviews}
                          dataSource={wakatime?.dataSource}
                          index={overview.githubProfile ? "02" : "01"}
                        />
                      </motion.div>
                    )}
                    {activeTab === "Activity" && <ActivityTimeline />}
                    {activeTab === "Consistency" && (
                      <div className="space-y-4">
                        {consistency && <ConsistencyHeatmap data={consistency} />}
                        <ContributionHistory history={github?.history} dataSource={github?.dataSource} index="02" />
                      </div>
                    )}
                    {activeTab === "Output" && (
                      <EngineeringOutputSection
                        engineeringOutput={engineeringOutput}
                        ossContributions={github?.ossContributions ?? null}
                        pinned={github?.pinned ?? null}
                        ai={wakatime?.ai ?? null}
                        wakatimeSource={wakatime?.dataSource ?? null}
                      />
                    )}
                    {activeTab === "Skills" && (
                      <div className="space-y-4">
                        {skills && <SkillSignals data={skills} />}
                        <LibrariesInUse
                          dependencies={wakatime?.breakdown?.dependencies}
                          dataSource={wakatime?.dataSource}
                          index="03"
                        />
                      </div>
                    )}
                    {activeTab === "Impact" && signals && (
                      <div className="space-y-4">
                        <NarrativeSummary narrative={signals.narrative} />
                        <EngineeringSignals data={signals} />
                      </div>
                    )}
                    {activeTab === "Goals" && (
                      <div className="space-y-4">
                        <GoalsSection isAdmin={isAdmin} />
                        <WakaTimeGoals goals={wakatime?.goals} index="02" />
                      </div>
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
