export interface WakaTimeNamedTotal {
  name: string;
  total_seconds: number;
  percent: number;
}

export interface WakaTimeSummaryDay {
  grand_total: { total_seconds: number };
  range: { date: string };
  languages: WakaTimeNamedTotal[];
}

export interface WakaTimeSummariesResponse {
  data: WakaTimeSummaryDay[];
}

export interface WakaTimeStatsResponse {
  data: {
    total_seconds: number;
    daily_average: number;
    best_day?: { date: string; total_seconds: number };
    languages: WakaTimeNamedTotal[];
    editors: WakaTimeNamedTotal[];
    projects: WakaTimeNamedTotal[];
    categories: WakaTimeNamedTotal[];
    dependencies?: WakaTimeNamedTotal[];
    ai_sessions?: number;
    ai_prompt_events_total?: number;
    ai_line_changes_total?: number;
    ai_additions?: number;
    ai_deletions?: number;
    human_additions?: number;
    human_deletions?: number;
    ai_model_line_changes?: Record<string, number>;
  };
}

export interface WakaTimeAllTimeResponse {
  data: { total_seconds: number; text: string };
}

export interface WakaTimeGoalsResponse {
  data: Array<{
    id: string;
    title: string;
    status: string;
    seconds: number;
    is_enabled?: boolean;
    projects?: string[];
    chart_data?: Array<{
      range: { text?: string; date?: string; start?: string };
      actual_seconds: number;
      goal_seconds: number;
      range_status: string;
    }>;
  }>;
}
