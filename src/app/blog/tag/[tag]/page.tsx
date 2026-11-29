import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogListingPage from "@/components/blog/BlogListingPage";
import JsonLd from "@/components/blog/JsonLd";
import { getPublishedPosts, getTaxonomy } from "@/lib/blog/queries";
import { blogQuery } from "@/lib/blog/format";
import { BLOG, SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

type Params = Promise<{ tag: string }>;
type SearchParams = Promise<{ q?: string; page?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tag } = await params;
  const name = decodeURIComponent(tag);
  return {
    title: `#${name} — ${BLOG.tagline}`,
    description: `Articles tagged #${name} by ${SITE_NAME}.`,
    alternates: { canonical: `${SITE_URL}/blog/tag/${tag}` },
  };
}

export default async function TagPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { tag: raw } = await params;
  const { q = "", page } = await searchParams;
  const tag = decodeURIComponent(raw).toLowerCase();
  const pageNum = Math.max(1, parseInt(page ?? "1", 10) || 1);
  const query = q.trim().slice(0, 100);

  const [result, taxonomy] = await Promise.all([
    getPublishedPosts({ page: pageNum, limit: BLOG.postsPerPage, tag, q: query || undefined }),
    getTaxonomy(),
  ]);

  if (result.pagination.total === 0 && !query && !taxonomy.tags.some((t) => t.name === tag)) {
    notFound();
  }

  const base = `/blog/tag/${encodeURIComponent(tag)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: BLOG.tagline, item: `${SITE_URL}${BLOG.path}` },
      { "@type": "ListItem", position: 3, name: `#${tag}`, item: `${SITE_URL}${base}` },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <BlogListingPage
        eyebrow={`${BLOG.title} / Tag`}
        title={`#${tag}`}
        lead={`Articles tagged #${tag}.`}
        result={result}
        taxonomy={taxonomy}
        query={query}
        activeTag={tag}
        hrefFor={(p) => `${base}${blogQuery({ q: query, page: p })}`}
      />
    </>
  );
}
