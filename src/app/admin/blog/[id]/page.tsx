"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import StatusMessage from "@/components/ui/StatusMessage";
import EditorShell from "@/components/admin/blog/EditorShell";
import { adminBlogApi, ApiError } from "@/lib/blog/admin-api";
import type { AdminPost } from "@/types/blog";

export default function EditBlogPostPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16">
          <StatusMessage kind="loading" title="Opening editor" />
        </div>
      }
    >
      <EditBlogPost />
    </Suspense>
  );
}

function EditBlogPost() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const isNew = searchParams.get("new") === "1";
  const [post, setPost] = useState<AdminPost | null>(null);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setPost(null);
    setError(null);
    adminBlogApi
      .get(id)
      .then((p) => !cancelled && setPost(p))
      .catch((e: ApiError) => !cancelled && setError({ message: e.message, status: e.status }));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <div className="space-y-6">
        <StatusMessage kind="error" title={error.status === 404 ? "Not found" : "Error"}>
          <p>{error.status === 404 ? "This post doesn't exist (anymore)." : error.message}</p>
        </StatusMessage>
        <Link href="/admin/blog" className="micro-cap underline underline-offset-4">
          Back to posts
        </Link>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="py-16">
        <StatusMessage kind="loading" title="Opening editor" />
      </div>
    );
  }

  return <EditorShell key={post.id} initialPost={post} isNew={isNew} />;
}
