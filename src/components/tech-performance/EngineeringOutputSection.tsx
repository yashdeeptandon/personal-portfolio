"use client";

import FeaturedRepos from "./FeaturedRepos";
import OssContributions from "./OssContributions";
import PinnedRepos from "./PinnedRepos";
import AiWorkflow from "./AiWorkflow";
import DataSourceBadge from "./DataSourceBadge";
import type {
  DataSourceInfo,
  EngineeringOutputSectionData,
  GitHubOssContributionsData,
  GitHubPinnedData,
  WakaTimeAiData,
} from "@/types/techPerformance";

const idx = (n: number) => String(n).padStart(2, "0");

export default function EngineeringOutputSection({
  engineeringOutput,
  ossContributions,
  pinned = null,
  ai = null,
  wakatimeSource = null,
}: {
  engineeringOutput: EngineeringOutputSectionData;
  ossContributions: GitHubOssContributionsData | null;
  pinned?: GitHubPinnedData | null;
  ai?: WakaTimeAiData | null;
  wakatimeSource?: DataSourceInfo | null;
}) {
  // Number the cards in render order; pinned/AI panels only appear when they have data.
  const hasPinned = (pinned?.repos?.length ?? 0) > 0;
  let n = 0;
  const pinnedIdx = hasPinned ? idx(++n) : undefined;
  const featuredIdx = idx(++n);
  const ossIdx = idx(++n);
  const aiIdx = idx(++n);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <DataSourceBadge info={engineeringOutput.dataSource} />
      </div>
      <PinnedRepos pinned={pinned} index={pinnedIdx} />
      <FeaturedRepos data={engineeringOutput} index={featuredIdx} />
      <OssContributions data={ossContributions} index={ossIdx} />
      <AiWorkflow ai={ai} dataSource={wakatimeSource} index={aiIdx} />
    </div>
  );
}
