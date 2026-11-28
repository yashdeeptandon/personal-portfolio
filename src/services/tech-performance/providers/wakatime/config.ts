/**
 * WakaTime credential. WakaTime made API keys write-only (plugins only), so
 * reads now need an OAuth access token (`waka_tok_…`) from
 * https://wakatime.com/oauth. WAKATIME_ACCESS_TOKEN is preferred;
 * WAKATIME_API_KEY is still read as a fallback (it may itself hold a
 * waka_tok_ token).
 */
function readCredential(): string | undefined {
  return process.env.WAKATIME_ACCESS_TOKEN?.trim() || process.env.WAKATIME_API_KEY?.trim() || undefined;
}

export function isWakaTimeConfigured(): boolean {
  return Boolean(readCredential());
}

export function getWakaTimeConfig(): { apiKey: string } {
  const apiKey = readCredential();
  if (!apiKey) {
    throw new Error("WakaTime is not configured — set WAKATIME_ACCESS_TOKEN");
  }
  return { apiKey };
}

export const WAKATIME_CONFIG = {
  API_URL: "https://wakatime.com/api/v1",
  // How far back the daily-summaries call reaches — bounds both the
  // upstream payload size and the streak/activity-chart window. WakaTime's
  // raw API data retention depends on the account's plan; this is a soft
  // limitation documented in the setup guide, not something this code can
  // fix — a shorter-than-expected history here is expected on free plans.
  ACTIVITY_WINDOW_DAYS: 365,
} as const;
