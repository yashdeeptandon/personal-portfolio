"use client";

import ChartCard from "@/components/ui/ChartCard";
import TechKPIRow from "./TechKPIRow";
import PeriodSelector from "./PeriodSelector";
import DataSourceBadge from "./DataSourceBadge";
import type { OverviewSectionData } from "@/types/techPerformance";
import type { TechPeriod } from "@/lib/tech-performance/period";

export default function OverviewSection({
  overview,
  period,
  onPeriodChange,
}: {
  overview: OverviewSectionData;
  period: TechPeriod;
  onPeriodChange: (period: TechPeriod) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <PeriodSelector value={period} onChange={onPeriodChange} />
        <div className="flex flex-wrap items-center gap-2">
          <DataSourceBadge info={overview.dataSources.github} />
          <DataSourceBadge info={overview.dataSources.wakatime} />
        </div>
      </div>

      <TechKPIRow overview={overview} />

      {overview.githubProfile && (
        <ChartCard index="01" title="GitHub profile" subtitle="Public account summary" expandable={false}>
          <dl className="hairline-grid grid-cols-1 sm:grid-cols-3">
            {[
              { label: "Login", value: overview.githubProfile.login, mono: true },
              { label: "Followers", value: overview.githubProfile.followers },
              { label: "Public repos", value: overview.githubProfile.publicRepos },
            ].map((f) => (
              <div key={f.label} className="px-4 py-4">
                <dt className="micro-cap text-muted-foreground">{f.label}</dt>
                <dd className={`mt-2 text-foreground ${f.mono ? "font-mono text-base" : "metric text-3xl"}`}>{f.value}</dd>
              </div>
            ))}
          </dl>
        </ChartCard>
      )}
    </div>
  );
}
