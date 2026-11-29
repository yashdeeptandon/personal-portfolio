import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogListingPage from "@/components/blog/BlogListingPage";
import JsonLd from "@/components/blog/JsonLd";
import { getPublishedPosts, getTaxonomy } from "@/lib/blog/queries";
import { blogQuery, labelize } from "@/lib/blog/format";
import { BLOG, SITE_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

type Params = Promise<{ category: string }>;
type SearchParams = Promise<{ q?: string; page?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  const name = labelize(decodeURIComponent(category));
  return {
    title: `${name} — ${BLOG.tagline}`,
    description: `Articles about ${name.toLowerCase()} by ${SITE_NAME}.`,
    alternates: { canonical: `${SITE_URL}/blog/category/${category}` },
  };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { category: raw } = await params;
  const { q = "", page } = await searchParams;
  const category = decodeURIComponent(raw).toLowerCase();
  const pageNum = Math.max(1, parseInt(page ?? "1", 10) || 1);
  const query = q.trim().slice(0, 100);

  const [result, taxonomy] = await Promise.all([
    getPublishedPosts({ page: pageNum, limit: BLOG.postsPerPage, category, q: query || undefined }),
    getTaxonomy(),
  ]);

  if (result.pagination.total === 0 && !query && !taxonomy.categories.some((c) => c.name === category)) {
    notFound();
  }

  const name = labelize(category);
  const base = `/blog/category/${encodeURIComponent(category)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: BLOG.tagline, item: `${SITE_URL}${BLOG.path}` },
      { "@type": "ListItem", position: 3, name, item: `${SITE_URL}${base}` },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <BlogListingPage
        eyebrow={`${BLOG.title} / Topic`}
        title={name}
        lead={`Everything filed under ${name.toLowerCase()}.`}
        result={result}
        taxonomy={taxonomy}
        query={query}
        activeCategory={category}
        hrefFor={(p) => `${base}${blogQuery({ q: query, page: p })}`}
      />
    </>
  );
}
