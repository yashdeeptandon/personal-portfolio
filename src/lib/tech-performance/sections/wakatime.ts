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
    breakdown: (breakdown?.data as WakaTimeBreakdownData | undefined) ?? null,
    ai: (ai?.data as WakaTimeAiData | undefined) ?? null,
    goals: (goals?.data as WakaTimeGoalsData | undefined) ?? null,
    dataSource: sourceInfo(summary, "wakatime"),
  };
}
