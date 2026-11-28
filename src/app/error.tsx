"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import StatusMessage from "@/components/ui/StatusMessage";
import { buttonVariants } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main"
      className="flex min-h-screen items-center bg-background text-foreground"
    >
      <div className="container-x py-24">
        <div className="max-w-2xl">
          <p className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
            <span className="text-foreground">System fault</span>
            <span aria-hidden className="h-px w-10 bg-foreground" />
            {error.digest && <span>Ref {error.digest}</span>}
          </p>
          <h1 className="mb-10 display-lg text-foreground">Something went wrong</h1>
          <StatusMessage kind="error" title="Error">
            An unexpected error interrupted this page. You can retry, or head
            back to the homepage.
          </StatusMessage>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => reset()}
              className={buttonVariants({ variant: "solid", size: "cta" })}
            >
              <RotateCcw aria-hidden />
              Try again
            </button>
            <Link href="/" className={buttonVariants({ variant: "cta", size: "cta" })}>
              <ArrowLeft aria-hidden />
              Back home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
