import { readSnapshot, sourceInfo } from "./shared";
import type {
  WakaTimeSummaryData,
  WakaTimeActivityData,
  WakaTimeBreakdownData,
  WakaTimeAiData,
  WakaTimeGoalsData,
} from "@/types/techPerformance";

export async function getWakatimeSection() {
  const [summary, activity, breakdown, ai, goals] = await Promise.all([
    readSnapshot("wakatime:summary", "wakatime"),
    readSnapshot("wakatime:activity", "wakatime"),
    readSnapshot("wakatime:breakdown", "wakatime"),
    readSnapshot("wakatime:ai", "wakatime"),
    readSnapshot("wakatime:goals", "wakatime"),
  ]);

  return {
    summary: (summary?.data as WakaTimeSummaryData | undefined) ?? null,
    activity: (activity?.data as WakaTimeActivityData | undefined) ?? null,
    // Strip project names even from snapshots stored before they stopped being saved.
    breakdown: breakdown?.data
      ? { ...(breakdown.data as unknown as WakaTimeBreakdownData), projects: [] }
      : null,
    ai: (ai?.data as WakaTimeAiData | undefined) ?? null,
    goals: (goals?.data as WakaTimeGoalsData | undefined) ?? null,
    dataSource: sourceInfo(summary, "wakatime"),
  };
}
