import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { BLOG } from "@/lib/site";

export default function PostNotFound() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation variant="page" />
      <main id="main" className="container-x pt-32 pb-24 md:pt-44 md:pb-32">
        <p className="micro-cap text-muted-foreground">404 — {BLOG.title}</p>
        <h1 className="mt-6 display-xl text-foreground">Article not found</h1>
        <p className="mt-6 max-w-xl body-lg text-muted-foreground">
          This article may have been unpublished, moved, or never existed. The archive is one step back.
        </p>
        <Link
          href="/blog"
          className="group mt-10 inline-flex min-h-12 items-center gap-3 rounded-full border border-foreground px-6 button-cap text-foreground transition-colors hover:bg-foreground hover:text-background"
        >
          <ArrowLeft aria-hidden className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1" />
          Back to {BLOG.title}
        </Link>
      </main>
      <Footer />
    </div>
  );
}
