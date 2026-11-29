/**
 * Breadcrumb trail model — shared by the visible <Breadcrumbs> component,
 * the smart back button and the schema.org BreadcrumbList JSON-LD.
 */
import { BLOG, absoluteUrl } from "@/lib/site";

export type Crumb = { label: string; href: string };

export const HOME_CRUMB: Crumb = { label: "Home", href: "/" };
export const JOURNAL_CRUMB: Crumb = { label: BLOG.title, href: BLOG.path };

/** Human labels for known path segments (public + admin). */
const SEGMENT_LABELS: Record<string, string> = {
  blog: BLOG.title,
  vitals: "Vitals",
  "dev-metrics": "Dev Metrics",
  newsletter: "Newsletter",
  unsubscribe: "Unsubscribe",
  admin: "Admin",
  new: "New post",
};

/**
 * Segments that are URL namespaces, not pages — `/blog/category` and
 * `/blog/tag` have no index route, so they never become their own crumb.
 */
const NAMESPACE_PATHS = new Set(["/blog/category", "/blog/tag"]);

const OBJECT_ID = /^[a-f0-9]{24}$/i;

function titleCase(segment: string): string {
  return segment
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function labelForSegment(segment: string, parentHref: string): string {
  // The public blog is branded "Journal"; the admin collection is plain "Blog".
  if (segment === "blog" && parentHref.startsWith("/admin")) return "Blog";
  const known = SEGMENT_LABELS[segment];
  if (known) return known;
  // Opaque ids under an admin collection are edit screens.
  if (OBJECT_ID.test(segment)) return parentHref.startsWith("/admin") ? "Edit post" : "Details";
  if (parentHref === "/blog/tag") return `#${segment}`;
  return titleCase(segment);
}

export interface BuildCrumbsOptions {
  /** First crumb. Defaults to Home (`/`). Its href is treated as the root path. */
  root?: Crumb;
  /** Exact-path label overrides, e.g. `{ "/admin/contact": "Contact Messages" }`. */
  labels?: Record<string, string>;
  /** Label for the final crumb (e.g. a post title the path doesn't carry). */
  current?: string;
}

/** Derive a trail from a pathname. Pure — safe on server and client. */
export function buildCrumbs(pathname: string, options: BuildCrumbsOptions = {}): Crumb[] {
  const root = options.root ?? HOME_CRUMB;
  const labels = options.labels ?? {};
  const clean = (pathname.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";

  const rootHref = root.href.replace(/\/+$/, "") || "/";
  const rootPrefix = rootHref === "/" ? "" : rootHref;
  if (rootPrefix && clean !== rootPrefix && !clean.startsWith(`${rootPrefix}/`)) {
    return [root];
  }

  const crumbs: Crumb[] = [{ ...root, label: labels[rootHref] ?? root.label }];
  const rest = clean.slice(rootPrefix.length).split("/").filter(Boolean);

  let href = rootPrefix;
  for (const raw of rest) {
    const parent = href || "/";
    href = `${href}/${raw}`;
    if (NAMESPACE_PATHS.has(href)) continue;
    let segment = raw;
    try {
      segment = decodeURIComponent(raw);
    } catch {
      /* keep raw */
    }
    crumbs.push({ href, label: labels[href] ?? labelForSegment(segment, parent) });
  }

  if (options.current && crumbs.length > 0) {
    crumbs[crumbs.length - 1] = { ...crumbs[crumbs.length - 1], label: options.current };
  }
  return crumbs;
}

/** Logical parent of the current page — the back button's no-history fallback. */
export function parentOf(crumbs: Crumb[]): Crumb | undefined {
  return crumbs.length >= 2 ? crumbs[crumbs.length - 2] : undefined;
}

/** Best label for an arbitrary in-site URL (used to name the back button). */
export function labelForPath(pathname: string): string {
  const trail = buildCrumbs(pathname);
  return trail[trail.length - 1].label;
}

/** schema.org BreadcrumbList for the same trail the page renders. */
export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: absoluteUrl(c.href),
    })),
  };
}
