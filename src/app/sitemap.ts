import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { getAllPublishedForFeed, getTaxonomy } from "@/lib/blog/queries";

export const revalidate = 3600;

const STATIC_ROUTES: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/blog", priority: 0.9, changeFrequency: "daily" },
  { path: "/vitals", priority: 0.5, changeFrequency: "weekly" },
  { path: "/dev-metrics", priority: 0.5, changeFrequency: "weekly" },
  { path: "/newsletter", priority: 0.4, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: new Date(),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  // The Docker build has no database; fall back to static routes if the DB
  // is unreachable so `next build` never fails on this file.
  try {
    const [posts, taxonomy] = await Promise.all([getAllPublishedForFeed(), getTaxonomy()]);
    for (const p of posts) {
      entries.push({
        url: `${SITE_URL}/blog/${p.slug}`,
        lastModified: new Date(p.updatedAt),
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
    for (const c of taxonomy.categories) {
      entries.push({ url: `${SITE_URL}/blog/category/${encodeURIComponent(c.name)}`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.5 });
    }
    for (const t of taxonomy.tags) {
      entries.push({ url: `${SITE_URL}/blog/tag/${encodeURIComponent(t.name)}`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.4 });
    }
  } catch {
    // ignore — static routes only
  }

  return entries;
}
