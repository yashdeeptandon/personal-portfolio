import Link from "next/link";
import { ArrowRight, BookOpen, Check, Layers, Zap } from "lucide-react";
import Newsletter from "@/components/Newsletter";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { buildCrumbs } from "@/lib/breadcrumbs";
import { buttonVariants } from "@/components/ui/button";
import { getPublishedPosts } from "@/lib/blog/queries";
import { labelize, readTimeLabel } from "@/lib/blog/format";
import type { PublicPostSummary } from "@/types/blog";

const benefits = [
  {
    icon: BookOpen,
    title: "Blog Updates",
    body: "Get notified when I publish new articles, tutorials, and insights about web development.",
  },
  {
    icon: Layers,
    title: "Project Updates",
    body: "Be the first to know about my latest projects, case studies, and open-source contributions.",
  },
  {
    icon: Zap,
    title: "Exclusive Content",
    body: "Access to exclusive tips, behind-the-scenes content, and early previews of upcoming work.",
  },
];

export const dynamic = "force-dynamic";

export default async function NewsletterPage() {
  let recentPosts: PublicPostSummary[] = [];
  try {
    recentPosts = (await getPublishedPosts({ page: 1, limit: 2 })).posts;
  } catch {
    recentPosts = [];
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation variant="page" />

      <main id="main">
        {/* Hero Section */}
        <header className="container-x pt-32 pb-16 md:pt-44 md:pb-24">
          <Breadcrumbs crumbs={buildCrumbs("/newsletter")} className="mb-10" />
          <p className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
            <span className="text-foreground">Newsletter</span>
            <span aria-hidden className="h-px w-10 bg-foreground" />
            <span>Subscribe</span>
          </p>
          <h1 className="display-xl text-foreground">Join My Newsletter</h1>
          <p className="mt-6 max-w-2xl body-lg text-muted-foreground">
            Get exclusive insights, tutorials, and updates on web development,
            React, Next.js, and my latest projects delivered directly to your
            inbox.
          </p>
          <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 micro-cap text-muted-foreground">
            {["No spam, ever", "Unsubscribe anytime", "Weekly updates"].map((item) => (
              <li key={item} className="inline-flex items-center gap-2">
                <Check aria-hidden className="size-3.5 text-foreground" />
                {item}
              </li>
            ))}
          </ul>
        </header>

        {/* Newsletter Signup */}
        <Newsletter />

        {/* What You'll Get */}
        <section aria-labelledby="benefits-heading" className="border-t border-border">
          <div className="container-x py-16 md:py-24">
            <h2 id="benefits-heading" className="mb-10 display-lg text-foreground">
              What You&apos;ll Get
            </h2>
            <ul className="hairline-grid grid-cols-1 md:grid-cols-3">
              {benefits.map(({ icon: Icon, title, body }, i) => (
                <li key={title} className="flex flex-col gap-6 p-6 md:p-10">
                  <div className="flex items-center justify-between">
                    <span className="micro-cap text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <Icon aria-hidden className="size-5 text-foreground" strokeWidth={1.5} />
                  </div>
                  <h3 className="display-sm text-foreground">{title}</h3>
                  <p className="text-muted-foreground">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Recent Posts Preview */}
        {recentPosts.length > 0 && (
          <section aria-labelledby="recent-heading" className="border-t border-border">
            <div className="container-x py-16 md:py-24">
              <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <h2 id="recent-heading" className="display-lg text-foreground">
                  Recent Blog Posts
                </h2>
                <Link href="/blog" className={buttonVariants({ variant: "cta", size: "cta" })}>
                  View All Posts
                  <ArrowRight aria-hidden />
                </Link>
              </div>
              <div className="hairline-grid grid-cols-1 md:grid-cols-2">
                {recentPosts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/blog/${post.slug}`}
                    className="group flex flex-col gap-4 p-6 transition-colors duration-300 hover:bg-surface md:p-10"
                  >
                    <div className="flex flex-wrap items-center gap-x-4 micro-cap text-muted-foreground">
                      {post.category && <span className="text-foreground">{labelize(post.category)}</span>}
                      <span>{readTimeLabel(post.readTime)}</span>
                    </div>
                    <h3 className="display-md text-foreground">{post.title}</h3>
                    <p className="text-muted-foreground line-clamp-3">{post.excerpt}</p>
                    <span className="mt-auto inline-flex items-center gap-2 pt-2 button-cap text-foreground">
                      Read more
                      <ArrowRight
                        aria-hidden
                        className="size-4 transition-transform duration-300 group-hover:translate-x-1.5"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
