import type { Metadata } from "next";
import BlogListingPage from "@/components/blog/BlogListingPage";
import JsonLd from "@/components/blog/JsonLd";
import { HOME_CRUMB, JOURNAL_CRUMB } from "@/lib/breadcrumbs";
import { getFeaturedPosts, getPublishedPosts, getTaxonomy } from "@/lib/blog/queries";
import { blogQuery } from "@/lib/blog/format";
import { AUTHOR, BLOG, SITE_NAME, SITE_URL } from "@/lib/site";

// Search + pagination come from the URL, so render per request; the data layer
// is cached with tags (see src/lib/blog/queries.ts). Nothing runs at build time.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string; page?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const { q, page } = await searchParams;
  const pageNum = Math.max(1, parseInt(page ?? "1", 10) || 1);
  const suffix = q ? ` — “${q}”` : pageNum > 1 ? ` — Page ${pageNum}` : "";
  return {
    title: `${BLOG.tagline}${suffix}`,
    description: BLOG.description,
    alternates: { canonical: `${SITE_URL}${BLOG.path}${pageNum > 1 ? `?page=${pageNum}` : ""}` },
    robots: q ? { index: false, follow: true } : undefined,
    openGraph: {
      title: `${BLOG.tagline} | ${SITE_NAME}`,
      description: BLOG.description,
      url: `${SITE_URL}${BLOG.path}`,
      type: "website",
    },
  };
}

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const { q = "", page } = await searchParams;
  const pageNum = Math.max(1, parseInt(page ?? "1", 10) || 1);
  const query = q.trim().slice(0, 100);

  const [result, featured, taxonomy] = await Promise.all([
    getPublishedPosts({ page: pageNum, limit: BLOG.postsPerPage, q: query || undefined }),
    query ? Promise.resolve([]) : getFeaturedPosts(1),
    getTaxonomy(),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: `${SITE_NAME} — ${BLOG.title}`,
    description: BLOG.description,
    url: `${SITE_URL}${BLOG.path}`,
    author: { "@type": "Person", name: AUTHOR.name, url: SITE_URL },
    blogPost: result.posts.map((p) => ({
      "@type": "BlogPosting",
      headline: p.title,
      url: `${SITE_URL}/blog/${p.slug}`,
      datePublished: p.publishedAt,
    })),
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <BlogListingPage
        eyebrow={BLOG.title}
        title={BLOG.tagline}
        lead={BLOG.description}
        result={result}
        taxonomy={taxonomy}
        crumbs={[HOME_CRUMB, JOURNAL_CRUMB]}
        query={query}
        featured={featured}
        hrefFor={(p) => `/blog${blogQuery({ q: query, page: p })}`}
      />
    </>
  );
}
