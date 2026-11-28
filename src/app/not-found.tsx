import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navigation variant="page" />
      <main id="main" className="flex flex-1 items-center">
        <div className="container-x pt-32 pb-20 md:pt-40">
          <p className="mb-8 flex items-center gap-4 micro-cap text-muted-foreground">
            <span className="text-foreground">Error 404</span>
            <span aria-hidden className="h-px w-10 bg-foreground" />
            <span>Signal lost</span>
          </p>
          <h1 className="display-xxl text-foreground">404</h1>
          <p className="mt-8 max-w-md caption text-muted-foreground">
            The page you are looking for has drifted out of range. It may have
            been moved, renamed, or never existed.
          </p>
          <Link
            href="/"
            className={buttonVariants({ variant: "cta", size: "cta", className: "mt-10" })}
          >
            <ArrowLeft aria-hidden />
            Back home
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
