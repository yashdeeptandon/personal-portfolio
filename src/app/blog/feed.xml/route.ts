import { AUTHOR, BLOG, SITE_NAME, SITE_URL, postUrl } from "@/lib/site";
import { getAllPublishedForFeed, type FeedEntry } from "@/lib/blog/queries";

export const revalidate = 3600;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function item(p: FeedEntry): string {
  const url = postUrl(p.slug);
  const categories = [p.category, ...p.tags].filter(Boolean).map((c) => `<category>${esc(c)}</category>`).join("");
  const enclosure = p.coverImage ? `<enclosure url="${esc(p.coverImage)}" type="image/jpeg" length="0" />` : "";
  return `<item>
  <title>${esc(p.title)}</title>
  <link>${url}</link>
  <guid isPermaLink="true">${url}</guid>
  <pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>
  <dc:creator>${esc(p.author || AUTHOR.name)}</dc:creator>
  <description>${esc(p.excerpt)}</description>
  ${categories}${enclosure}
</item>`;
}

export async function GET(): Promise<Response> {
  let posts: FeedEntry[] = [];
  try {
    posts = await getAllPublishedForFeed(100);
  } catch {
    posts = [];
  }

  const lastBuild = posts[0] ? new Date(posts[0].publishedAt).toUTCString() : new Date().toUTCString();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
  <title>${esc(`${SITE_NAME} — ${BLOG.title}`)}</title>
  <link>${SITE_URL}${BLOG.path}</link>
  <description>${esc(BLOG.description)}</description>
  <language>en</language>
  <lastBuildDate>${lastBuild}</lastBuildDate>
  <atom:link href="${SITE_URL}${BLOG.feedPath}" rel="self" type="application/rss+xml" />
  ${posts.map(item).join("\n")}
</channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
