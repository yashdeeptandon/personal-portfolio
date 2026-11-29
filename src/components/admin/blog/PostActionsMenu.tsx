"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Eye, Upload, Download, Copy, Archive, Trash2, Star, StarOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { adminBlogApi, ApiError } from "@/lib/blog/admin-api";
import type { AdminPostSummary } from "@/types/blog";

interface Props {
  post: AdminPostSummary;
  onChanged: () => void;
}

export function previewHref(post: { slug: string; id: string }) {
  return `/blog/${post.slug}?preview=1&id=${post.id}`;
}

export default function PostActionsMenu({ post, onChanged }: Props) {
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (label: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(success);
      onChanged();
    } catch (e) {
      const err = e as ApiError;
      const blockers = (err.data as { blockers?: string[] } | undefined)?.blockers;
      toast.error(`${label} failed`, { description: blockers?.length ? blockers.join(" · ") : err.message });
    } finally {
      setBusy(false);
    }
  };

  const isLive = post.status === "published";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="hairline" size="sm" aria-label={`Actions for ${post.title || "Untitled"}`} disabled={busy} />}
        >
          <MoreHorizontal className="size-3.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuItem onClick={() => router.push(`/admin/blog/${post.id}`)}>
            <Pencil aria-hidden /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => window.open(previewHref(post), "_blank", "noopener")}>
            <Eye aria-hidden /> Preview
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {isLive ? (
            <DropdownMenuItem onClick={() => run("Unpublish", () => adminBlogApi.unpublish(post.id), "Post unpublished")}>
              <Download aria-hidden /> Unpublish
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => run("Publish", () => adminBlogApi.publish(post.id), "Post published")}>
              <Upload aria-hidden /> {post.status === "scheduled" ? "Publish now" : "Publish"}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={() =>
              run("Update", () => adminBlogApi.patch(post.id, { featured: !post.featured }), post.featured ? "Removed from featured" : "Marked as featured")
            }
          >
            {post.featured ? <StarOff aria-hidden /> : <Star aria-hidden />} {post.featured ? "Unfeature" : "Feature"}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              run(
                "Duplicate",
                async () => {
                  const copy = await adminBlogApi.duplicate(post.id);
                  router.push(`/admin/blog/${copy.id}`);
                },
                "Draft copy created"
              )
            }
          >
            <Copy aria-hidden /> Duplicate
          </DropdownMenuItem>
          {post.status !== "archived" && (
            <DropdownMenuItem onClick={() => run("Archive", () => adminBlogApi.unpublish(post.id, true), "Post archived")}>
              <Archive aria-hidden /> Archive
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{post.title || "Untitled"}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {isLive
                ? "This post is live. Deleting it will break its public URL permanently. Consider unpublishing or archiving instead."
                : "This permanently removes the post and its draft. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => run("Delete", () => adminBlogApi.remove(post.id), "Post deleted")}
            >
              Delete post
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
