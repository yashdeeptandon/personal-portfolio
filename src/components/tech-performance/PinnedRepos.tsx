"use client";

import ChartCard from "@/components/ui/ChartCard";
import RepoCard from "./RepoCard";
import type { GitHubPinnedData } from "@/types/techPerformance";

/** Repos pinned on the GitHub profile — rendered only when there are any. */
export default function PinnedRepos({
  pinned,
  index,
}: {
  pinned: GitHubPinnedData | null | undefined;
  index?: string;
}) {
  const repos = pinned?.repos ?? [];
  if (repos.length === 0) return null;

  return (
    <ChartCard
      index={index}
      title="Pinned on GitHub"
      subtitle="Repositories I've chosen to highlight on my profile"
      fullWidth
      expandable={false}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {repos.map((repo) => (
          <RepoCard key={repo.fullName} repo={repo} />
        ))}
      </div>
    </ChartCard>
  );
}
