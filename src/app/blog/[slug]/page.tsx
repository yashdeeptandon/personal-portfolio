import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/config";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import Newsletter from "@/components/Newsletter";
import Badge from "@/components/ui/Badge";
import ArticleBody from "@/components/blog/ArticleBody";
import TableOfContents from "@/components/blog/TableOfContents";
import ReadingProgress from "@/components/blog/ReadingProgress";
import ShareBar from "@/components/blog/ShareBar";
import LikeButton from "@/components/blog/LikeButton";
import ViewBeacon from "@/components/blog/ViewBeacon";
import AuthorCard from "@/components/blog/AuthorCard";
import RelatedPosts from "@/components/blog/RelatedPosts";
import AdjacentNav from "@/components/blog/AdjacentNav";
import JsonLd from "@/components/blog/JsonLd";
import PreviewBar from "@/components/blog/PreviewBar";
import { getAdjacentPosts, getPostBySlug, getPostForPreview, getRelatedPosts } from "@/lib/blog/queries";
import { isValidSlug } from "@/lib/blog/slug";
import { formatDate, labelize, readTimeLabel } from "@/lib/blog/format";
import { AUTHOR, BLOG, SITE_NAME, SITE_URL, postUrl } from "@/lib/site";
import type { PublicPost } from "@/types/blog";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<{ preview?: string; id?: string }>;

type Resolved = { kind: "post"; post: PublicPost; preview: boolean } | { kind: "redirect"; slug: string } | { kind: "missing" };

async function resolve(slug: string, sp: { preview?: string; id?: string }): Promise<Resolved> {
  if (sp.preview === "1" || sp.preview === "true") {
    const session = await getServerSession(authOptions);
    if (session?.user?.role === "admin" && session.user.isActive) {
      const post = await getPostForPreview(sp.id || slug);
      if (post) return { kind: "post", post, preview: true };
    }
  }
  if (!isValidSlug(slug)) return { kind: "missing" };
  const result = await getPostBySlug(slug);
  if (result.kind === "post") return { kind: "post", post: result.post, preview: false };
  return result;
}

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const resolved = await resolve(slug, sp);
  if (resolved.kind !== "post") return { title: "Article not found", robots: { index: false } };
  const { post, preview } = resolved;

  const title = post.seo.metaTitle || post.title;
  const description = post.seo.metaDescription || post.excerpt || post.subtitle || BLOG.description;
  const canonical = post.seo.canonicalUrl || postUrl(post.slug);
  const image = post.seo.ogImage || post.coverImage?.url;
  const noIndex = preview || post.seo.noIndex;

  return {
    title,
    description,
    keywords: post.seo.keywords?.length ? post.seo.keywords : post.tags,
    authors: [{ name: post.author || AUTHOR.name, url: SITE_URL }],
    alternates: { canonical },
    robots: noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.author || AUTHOR.name],
      section: post.category ? labelize(post.category) : undefined,
      tags: post.tags,
      ...(image ? { images: [{ url: image, alt: post.coverImage?.alt || title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: AUTHOR.twitter,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function BlogPostPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const resolved = await resolve(slug, sp);

  if (resolved.kind === "redirect") permanentRedirect(`/blog/${resolved.slug}`);
  if (resolved.kind === "missing") notFound();
  const { post, preview } = resolved;

  const [related, adjacent] = await Promise.all([
    getRelatedPosts(post.id, post.category, post.tags, 3),
    getAdjacentPosts(post.publishedAt, post.id),
  ]);

  const url = postUrl(post.slug);
  const wasUpdated = new Date(post.updatedAt).getTime() - new Date(post.publishedAt).getTime() > 86_400_000;
  const hasToc = post.toc.length >= 2;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    alternativeHeadline: post.subtitle,
    description: post.excerpt,
    image: post.coverImage?.url ? [post.coverImage.url] : undefined,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { "@type": "Person", name: post.author || AUTHOR.name, url: SITE_URL },
    publisher: { "@type": "Person", name: AUTHOR.name, url: SITE_URL },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    wordCount: post.wordCount,
    keywords: post.tags.join(", "),
    articleSection: post.category ? labelize(post.category) : undefined,
    isAccessibleForFree: true,
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: BLOG.tagline, item: `${SITE_URL}${BLOG.path}` },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {!preview && <JsonLd data={jsonLd} />}
      {!preview && <JsonLd data={breadcrumbs} />}
      {preview && post.status && <PreviewBar id={post.id} status={post.status} />}
      {!preview && <ViewBeacon slug={post.slug} />}
      <ReadingProgress />
      <Navigation variant="page" />

      <main id="main">
        <article>
          {/* Header */}
          <header className={`container-x pb-14 md:pb-16 ${preview ? "pt-40 md:pt-52" : "pt-32 md:pt-44"}`}>
            <Link
              href="/blog"
              className="group mb-12 inline-flex min-h-11 items-center gap-2 micro-cap text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft aria-hidden className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1" />
              Back to {BLOG.title}
            </Link>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-border py-3 micro-cap text-muted-foreground">
              {post.category && (
                <Link href={`/blog/category/${encodeURIComponent(post.category)}`} className="text-foreground underline-offset-4 hover:underline">
                  {labelize(post.category)}
                </Link>
              )}
              <time dateTime={post.publishedAt}>{formatDate(post.publishedAt, "long")}</time>
              {wasUpdated && (
                <span>
                  Updated <time dateTime={post.updatedAt}>{formatDate(post.updatedAt)}</time>
                </span>
              )}
              <span>{readTimeLabel(post.readTime)}</span>
              <span>By {post.author || AUTHOR.name}</span>
            </div>

            <h1 className="mt-10 max-w-5xl display-xl text-foreground">{post.title}</h1>
            {(post.subtitle || post.excerpt) && (
              <p className="mt-8 max-w-2xl body-lg text-muted-foreground">{post.subtitle || post.excerpt}</p>
            )}

            {post.tags.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="Tags">
                {post.tags.map((tag) => (
                  <li key={tag}>
                    <Link href={`/blog/tag/${encodeURIComponent(tag)}`} className="inline-flex transition-colors hover:text-foreground">
                      <Badge variant="outline">#{tag}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </header>

          {/* Cover */}
          {post.coverImage && (
            <figure className="container-x pb-4">
              <div className="group relative aspect-[16/9] overflow-hidden border border-border">
                <Image
                  src={post.coverImage.url}
                  alt={post.coverImage.alt}
                  fill
                  priority
                  sizes="(min-width: 1280px) 1216px, 100vw"
                  className="object-cover grayscale transition-[filter] duration-700 ease-out-expo group-hover:grayscale-0"
                />
              </div>
              {post.coverImage.caption && (
                <figcaption className="mt-3 micro-cap text-muted-foreground">{post.coverImage.caption}</figcaption>
              )}
            </figure>
          )}

          {/* Body */}
          <div className="border-t border-border">
            <div className="container-x py-14 md:py-20">
              {hasToc && (
                <details className="mb-10 border border-border xl:hidden">
                  <summary className="cursor-pointer list-none px-5 py-4 micro-cap text-foreground [&::-webkit-details-marker]:hidden">
                    On this page
                  </summary>
                  <div className="border-t border-border px-5 py-4 text-sm">
                    <TableOfContents toc={post.toc} compact />
                  </div>
                </details>
              )}

              <div className="xl:grid xl:grid-cols-[200px_minmax(0,680px)_200px] xl:justify-center xl:gap-x-14">
                <aside className="hidden xl:block">
                  <div className="sticky top-28">{hasToc && <TableOfContents toc={post.toc} />}</div>
                </aside>

                <ArticleBody html={post.contentHtml} />

                <aside className="hidden xl:block">
                  <div className="sticky top-28 flex flex-col gap-6">
                    <div>
                      <p className="mb-4 micro-cap text-muted-foreground">Share</p>
                      <ShareBar url={url} title={post.title} layout="column" />
                    </div>
                    {!preview && (
                      <div>
                        <p className="mb-4 micro-cap text-muted-foreground">Appreciate</p>
                        <LikeButton slug={post.slug} initialLikes={post.likes} />
                      </div>
                    )}
                  </div>
                </aside>
              </div>

              {/* Mobile / tablet actions */}
              <div className="mx-auto mt-14 flex max-w-[680px] flex-wrap items-center justify-between gap-4 border-t border-border pt-8 xl:hidden">
                <ShareBar url={url} title={post.title} />
                {!preview && <LikeButton slug={post.slug} initialLikes={post.likes} />}
              </div>
            </div>
          </div>

          {/* Author */}
          <aside aria-label="Author" className="border-t border-border">
            <div className="container-x py-12 md:py-16">
              <AuthorCard />
            </div>
          </aside>

          <AdjacentNav previous={adjacent.previous} next={adjacent.next} />
          <RelatedPosts posts={related} />
        </article>

        <Newsletter />
      </main>

      <Footer />
    </div>
  );
}
