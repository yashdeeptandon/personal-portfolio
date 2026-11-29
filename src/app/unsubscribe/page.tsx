"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import StatusMessage from "@/components/ui/StatusMessage";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { HOME_CRUMB, type Crumb } from "@/lib/breadcrumbs";

const CRUMBS: Crumb[] = [
  HOME_CRUMB,
  { label: "Newsletter", href: "/newsletter" },
  { label: "Unsubscribe", href: "/unsubscribe" },
];
import { buttonVariants } from "@/components/ui/button";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error" | "already">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const unsubscribe = async () => {
      const subscriberId = searchParams.get("id");
      const email = searchParams.get("email");

      if (!subscriberId && !email) {
        setStatus("error");
        setMessage("Invalid unsubscribe link. Missing required parameters.");
        return;
      }

      try {
        const params = new URLSearchParams();
        if (subscriberId) params.append("id", subscriberId);
        if (email) params.append("email", email);

        const response = await fetch(`/api/newsletter/unsubscribe?${params.toString()}`);
        const data = await response.json();

        if (response.ok) {
          if (data.data?.status === "unsubscribed") {
            if (data.message?.includes("already")) {
              setStatus("already");
            } else {
              setStatus("success");
            }
            setMessage(data.data.message || data.message);
          }
        } else {
          setStatus("error");
          setMessage(data.message || "Failed to unsubscribe. Please try again.");
        }
      } catch (error) {
        console.error("Unsubscribe error:", error);
        setStatus("error");
        setMessage("An unexpected error occurred. Please try again later.");
      }
    };

    unsubscribe();
  }, [searchParams]);

  const view = {
    loading: {
      kind: "loading" as const,
      title: "Processing...",
      text: "Please wait while we unsubscribe you from our newsletter.",
    },
    success: {
      kind: "success" as const,
      title: "Successfully Unsubscribed",
      text: message || "You have been successfully unsubscribed from our newsletter.",
    },
    already: {
      kind: "info" as const,
      title: "Already Unsubscribed",
      text: message || "You are already unsubscribed from our newsletter.",
    },
    error: {
      kind: "error" as const,
      title: "Unsubscribe Failed",
      text: message || "We couldn't process your unsubscribe request. Please try again.",
    },
  }[status];

  return (
    <UnsubscribeShell eyebrow="Unsubscribe" title={view.title}>
      <StatusMessage kind={view.kind}>{view.text}</StatusMessage>

      {/* Action Buttons */}
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className={buttonVariants({ variant: "cta", size: "cta" })}>
          <ArrowLeft aria-hidden />
          Return to Homepage
        </Link>

        {status === "error" && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={buttonVariants({ variant: "solid", size: "cta" })}
          >
            <RotateCcw aria-hidden />
            Try Again
          </button>
        )}
      </div>

      {/* Contact Support */}
      <p className="mt-12 border-t border-border pt-6 caption text-muted-foreground">
        Having trouble? Contact me at{" "}
        <a
          href="mailto:yashdeeptandon007@gmail.com"
          className="text-foreground underline underline-offset-4"
        >
          yashdeeptandon007@gmail.com
        </a>
      </p>
    </UnsubscribeShell>
  );
}

function UnsubscribeShell({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navigation variant="page" />
      <main id="main" className="flex flex-1 items-center">
        <div className="container-x pt-32 pb-20 md:pt-40">
          <div className="max-w-2xl">
            <Breadcrumbs crumbs={CRUMBS} className="mb-10" />
            <p className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
              <span className="text-foreground">Newsletter</span>
              <span aria-hidden className="h-px w-10 bg-foreground" />
              <span>{eyebrow}</span>
            </p>
            <h1 className="mb-10 display-lg text-foreground">{title}</h1>
            {children}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense
      fallback={
        <UnsubscribeShell eyebrow="Unsubscribe" title="Loading...">
          <StatusMessage kind="loading" />
        </UnsubscribeShell>
      }
    >
      <UnsubscribeContent />
    </Suspense>
  );
}
