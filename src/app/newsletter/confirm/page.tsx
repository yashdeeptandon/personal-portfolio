"use client";

import { useState, Suspense } from "react";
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
  { label: "Confirm", href: "/newsletter/confirm" },
];
import { buttonVariants } from "@/components/ui/button";

function ConfirmContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"confirm" | "loading" | "success" | "error">(
    token ? "confirm" : "error"
  );
  const [message, setMessage] = useState(
    token ? "" : "This confirmation link is invalid or incomplete. Please use the link from your confirmation email."
  );

  // Confirming is an explicit POST on button press, never on page load,
  // so mail scanners and link prefetchers can't subscribe anyone.
  const confirm = async () => {
    setStatus("loading");
    try {
      const response = await fetch("/api/newsletter/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (response.ok) {
        setStatus("success");
        setMessage(data.data?.message || data.message);
      } else {
        setStatus("error");
        setMessage(data.error || data.message || "Failed to confirm. Please try again.");
      }
    } catch (error) {
      console.error("Confirm error:", error);
      setStatus("error");
      setMessage("An unexpected error occurred. Please try again later.");
    }
  };

  const view = {
    confirm: {
      kind: "info" as const,
      title: "Confirm subscription",
      text: "Click below to confirm you want to receive the newsletter.",
    },
    loading: {
      kind: "loading" as const,
      title: "Processing...",
      text: "Confirming your subscription...",
    },
    success: {
      kind: "success" as const,
      title: "You're subscribed",
      text: message || "Your subscription is confirmed.",
    },
    error: {
      kind: "error" as const,
      title: "Confirmation Failed",
      text: message || "We couldn't confirm your subscription. Please try again.",
    },
  }[status];

  return (
    <ConfirmShell eyebrow="Confirm" title={view.title}>
      <StatusMessage kind={view.kind}>{view.text}</StatusMessage>

      {/* Action Buttons */}
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        {status === "confirm" && (
          <button
            type="button"
            onClick={confirm}
            className={buttonVariants({ variant: "cta", size: "cta" })}
          >
            Confirm subscription
          </button>
        )}

        <Link href="/" className={buttonVariants({ variant: status === "confirm" ? "solid" : "cta", size: "cta" })}>
          <ArrowLeft aria-hidden />
          Return to Homepage
        </Link>

        {status === "error" && token && (
          <button
            type="button"
            onClick={confirm}
            className={buttonVariants({ variant: "solid", size: "cta" })}
          >
            <RotateCcw aria-hidden />
            Try Again
          </button>
        )}
      </div>

      {/* Contact Support */}
      <p className="mt-12 border-t border-border pt-6 caption text-muted-foreground">
        Didn&apos;t sign up? Ignore the email and you won&apos;t be subscribed. Questions? Contact me at{" "}
        <a
          href="mailto:yashdeeptandon007@gmail.com"
          className="text-foreground underline underline-offset-4"
        >
          yashdeeptandon007@gmail.com
        </a>
      </p>
    </ConfirmShell>
  );
}

function ConfirmShell({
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

export default function ConfirmPage() {
  return (
    <Suspense
      fallback={
        <ConfirmShell eyebrow="Confirm" title="Loading...">
          <StatusMessage kind="loading" />
        </ConfirmShell>
      }
    >
      <ConfirmContent />
    </Suspense>
  );
}
