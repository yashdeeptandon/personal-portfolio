"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import StatusMessage from "@/components/ui/StatusMessage";
import { adminBlogApi } from "@/lib/blog/admin-api";

/**
 * Creating a post is a single step: make an untitled draft, then hand over
 * to the editor where everything (including the title) autosaves.
 */
export default function NewBlogPostPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    adminBlogApi
      .create({ title: "Untitled post" })
      .then((post) => router.replace(`/admin/blog/${post.id}?new=1`))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not create a draft"));
  }, [router]);

  if (error) {
    return (
      <StatusMessage kind="error">
        <p>{error}</p>
        <button
          onClick={() => {
            started.current = false;
            setError("");
            router.refresh();
          }}
          className="mt-2 micro-cap underline underline-offset-4"
        >
          Try again
        </button>
      </StatusMessage>
    );
  }

  return (
    <div className="py-16">
      <StatusMessage kind="loading" title="Creating draft" />
    </div>
  );
}
