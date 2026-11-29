import { Suspense } from "react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import Newsletter from "@/components/Newsletter";
import type { PublicListResult, PublicPostSummary, Taxonomy } from "@/types/blog";
import PostList from "./PostList";
import FeaturedPost from "./FeaturedPost";
import Pagination from "./Pagination";
import TaxonomyStrip from "./TaxonomyStrip";
import BlogSearch from "./BlogSearch";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import type { Crumb } from "@/lib/breadcrumbs";

interface Props {
  eyebrow: string;
  title: string;
  lead: string;
  result: PublicListResult;
  taxonomy: Taxonomy;
  query?: string;
  activeCategory?: string;
  activeTag?: string;
  featured?: PublicPostSummary[];
  hrefFor: (page: number) => string;
  totalLabel?: string;
  /** Location trail shown above the eyebrow. */
  crumbs?: Crumb[];
  /** Show the smart back button with the trail. */
  back?: boolean;
}

/** Shared frame for /blog, /blog/category/[c] and /blog/tag/[t]. */
export default function BlogListingPage({
  eyebrow,
  title,
  lead,
  result,
  taxonomy,
  query = "",
  activeCategory,
  activeTag,
  featured = [],
  hrefFor,
  totalLabel,
  crumbs,
  back = true,
}: Props) {
  const { posts, pagination } = result;
  const showFeatured = featured.length > 0 && !query && pagination.page === 1;
  // Don't repeat the lead story in the list on page one.
  const listPosts = showFeatured ? posts.filter((p) => p.id !== featured[0].id) : posts;
  const startIndex = (pagination.page - 1) * pagination.limit;
  const sectionIndex = showFeatured ? "02" : "01";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation variant="page" />

      <main id="main">
        <header className="container-x pt-32 pb-14 md:pt-44 md:pb-20">
          {crumbs && <Breadcrumbs crumbs={crumbs} back={back} className="mb-10" />}
          <p className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
            <span className="text-foreground">{eyebrow}</span>
            <span aria-hidden className="h-px w-10 bg-foreground" />
            <span>{totalLabel ?? `${pagination.total} ${pagination.total === 1 ? "entry" : "entries"}`}</span>
          </p>
          <h1 className="display-xl text-foreground">{title}</h1>
          <p className="mt-6 max-w-2xl body-lg text-muted-foreground">{lead}</p>
        </header>

        {showFeatured && (
          <section aria-labelledby="featured-heading" className="border-t border-border">
            <div className="container-x py-12 md:py-16">
              <h2 id="featured-heading" className="mb-8 micro-cap text-foreground">
                01 — Featured
              </h2>
              <FeaturedPost post={featured[0]} />
            </div>
          </section>
        )}

        <section aria-labelledby="all-heading" className="border-t border-border">
          <div className="container-x py-12 md:py-16">
            <div className="mb-8 grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 id="all-heading" className="micro-cap text-foreground">
                  {sectionIndex} — {query ? `Results for “${query}”` : activeTag ? `Tagged #${activeTag}` : "All Articles"}
                </h2>
                <div className="mt-6">
                  <TaxonomyStrip taxonomy={taxonomy} activeCategory={activeCategory} activeTag={activeTag} />
                </div>
              </div>
              <div className="lg:col-span-5">
                <Suspense fallback={<div className="h-12 border border-border" />}>
                  <BlogSearch initialQuery={query} />
                </Suspense>
              </div>
            </div>

            <PostList
              posts={listPosts}
              startIndex={startIndex}
              emptyTitle={query ? "No matching articles" : "Nothing published yet"}
              emptyBody={query ? "Try a different term, or browse by topic above." : "New articles will appear here as soon as they are published."}
            />
            <Pagination pagination={pagination} hrefFor={hrefFor} />
          </div>
        </section>

        <Newsletter />
      </main>

      <Footer />
    </div>
  );
}
