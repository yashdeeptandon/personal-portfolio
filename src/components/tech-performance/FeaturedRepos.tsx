"use client";

import ChartCard from "@/components/ui/ChartCard";
import RepoCard from "./RepoCard";
import { ChartEmpty } from "@/components/ui/chart-kit";
import type { EngineeringOutputSectionData } from "@/types/techPerformance";

export default function FeaturedRepos({
  data,
  index = "01",
}: {
  data: EngineeringOutputSectionData;
  index?: string;
}) {
  const hasFeatured = data.featured.length > 0;
  const repos = hasFeatured ? data.featured : data.mostActive;

  return (
    <ChartCard
      title={hasFeatured ? "Featured projects" : "Most active repositories"}
      subtitle={
        hasFeatured
          ? "Curated projects with live GitHub stats"
          : "No projects marked as featured yet — showing recent GitHub activity instead"
      }
      index={index}
      fullWidth
      expandable={false}
    >
      {repos.length === 0 ? (
        <ChartEmpty height={160} label="No repositories to show yet" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {repos.map((repo) => (
            <RepoCard key={"title" in repo ? repo.title : repo.fullName} repo={repo} />
          ))}
        </div>
      )}
    </ChartCard>
  );
}
