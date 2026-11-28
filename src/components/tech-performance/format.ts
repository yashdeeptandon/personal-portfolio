/** Small display formatters shared by the WakaTime/GitHub detail panels. */

/** 15_120 → "4h 12m"; under an hour → "42m". */
export function formatHM(seconds: number): string {
  const totalMin = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Split seconds into whole hours + a "h Ym" suffix — lets StatCard count up the hours. */
export function hmParts(seconds: number): { value: number; suffix: string } {
  const totalMin = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return { value: h, suffix: m === 0 ? "h" : `h ${m}m` };
}

/** "2026-03-14" → "Mar 14, 2026" (UTC, so the calendar day never shifts). */
export function formatDay(date: string | null | undefined): string | undefined {
  if (!date) return undefined;
  const d = new Date(date.length === 10 ? `${date}T00:00:00Z` : date);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** 107_600 → { value: 107.6, suffix: "k", decimals: 1 } for a counting StatCard. */
export function compactParts(n: number): { value: number; suffix: string; decimals: number } {
  if (n >= 1_000_000) return { value: Math.round(n / 100_000) / 10, suffix: "m", decimals: 1 };
  if (n >= 1_000) return { value: Math.round(n / 100) / 10, suffix: "k", decimals: 1 };
  return { value: n, suffix: "", decimals: 0 };
}

/** 107_600 → "107.6k". */
export function formatCompact(n: number): string {
  const p = compactParts(n);
  return `${p.decimals ? p.value.toFixed(p.decimals) : p.value}${p.suffix}`;
}

/** Seconds → hours with one decimal, e.g. "12.4h". */
export function formatHours1(seconds: number): string {
  return `${(seconds / 3600).toFixed(1)}h`;
}
