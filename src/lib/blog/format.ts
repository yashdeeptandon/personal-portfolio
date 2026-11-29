/** Presentation helpers shared by public and admin blog UI. */

const LABELS: Record<string, string> = {
  nextjs: "Next.js",
  nodejs: "Node.js",
  javascript: "JavaScript",
  typescript: "TypeScript",
  api: "API",
  devops: "DevOps",
  ai: "AI",
  "full-stack": "Full-Stack",
  "tips-tricks": "Tips & Tricks",
  css: "CSS",
  html: "HTML",
  ux: "UX",
  ui: "UI",
};

/** "web-development" → "Web Development" (with a few well-known overrides). */
export function labelize(slug: string): string {
  if (!slug) return "";
  if (LABELS[slug]) return LABELS[slug];
  return slug
    .split("-")
    .map((w) => (LABELS[w] ? LABELS[w] : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

export function formatDate(iso: string | Date | undefined, style: "short" | "long" = "short"): string {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: style === "long" ? "long" : "short",
    day: "2-digit",
  });
}

export function formatDateTime(iso: string | Date | undefined): string {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function readTimeLabel(minutes: number): string {
  if (!minutes) return "< 1 min read";
  return `${minutes} min read`;
}

export function timeAgo(iso: string | Date | undefined): string {
  if (!iso) return "";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const diff = Date.now() - d.getTime();
  const s = Math.round(diff / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(d);
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Build the /blog?… query string from a partial set of params. */
export function blogQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || (k === "page" && v === 1)) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}
