"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  PlusIcon,
  PencilIcon,
  EyeIcon,
  HeartIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";
import StatusMessage from "@/components/ui/StatusMessage";
import { Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BlogPost {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  status: "draft" | "published" | "archived";
  author: string;
  views: number;
  likes: number;
  readTime: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  category: string;
}

interface BlogListResponse {
  success: boolean;
  data: BlogPost[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

const STATUS_BADGE: Record<string, BadgeVariant> = {
  published: "success",
  draft: "warning",
  archived: "neutral",
};

export default function BlogManagement() {
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<
    BlogListResponse["pagination"] | null
  >(null);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);

  const fetchBlogs = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
        ...(statusFilter !== "all" && { status: statusFilter }),
        ...(searchTerm && { search: searchTerm }),
      });

      const response = await fetch(`/api/blog?${params}`);

      if (!response.ok) {
        throw new Error("Failed to fetch blogs");
      }

      const data: BlogListResponse = await response.json();
      setBlogs(data.data);
      setPagination(data.pagination);
    } catch (error) {
      console.error("Error fetching blogs:", error);
      setError("Failed to load blog posts");
    } finally {
      setLoading(false);
    }
  }, [currentPage, statusFilter, searchTerm]);

  useEffect(() => {
    fetchBlogs();
  }, [fetchBlogs]);

  const handleDelete = async (blogId: string, title: string) => {
    if (
      !confirm(
        `Are you sure you want to delete "${title}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setDeleteLoading(blogId);
      const response = await fetch(`/api/blog/${blogId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete blog post");
      }

      await fetchBlogs();
    } catch (error) {
      console.error("Error deleting blog:", error);
      alert("Failed to delete blog post");
    } finally {
      setDeleteLoading(null);
    }
  };

  const handleStatusChange = async (blogId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/blog/${blogId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error("Failed to update blog status");
      }

      await fetchBlogs();
    } catch (error) {
      console.error("Error updating blog status:", error);
      alert("Failed to update blog status");
    }
  };

  if (loading && blogs.length === 0) {
    return (
      <div className="py-16">
        <StatusMessage kind="loading" title="Loading posts" />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="sm:flex sm:items-end sm:justify-between">
        <div>
          <p className="micro-cap text-muted-foreground">Admin / Content</p>
          <h1 className="mt-3 display-lg text-foreground">
            Blog Management
          </h1>
          <p className="mt-3 caption text-muted-foreground">
            Create, edit, and manage your blog posts
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <Button variant="solid" size="cta" render={<Link href="/admin/blog/new" />}>
            <PlusIcon className="size-3.5" aria-hidden />
            New Blog Post
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="border-y border-border py-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <label htmlFor="search" className="micro-cap text-muted-foreground">
                Search
              </label>
              <div className="relative">
                <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  id="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search blog posts..."
                  className="min-h-11 pl-9"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="status" className="micro-cap text-muted-foreground">
                Status
              </label>
              <Select
                value={statusFilter}
                onValueChange={(value) => setStatusFilter((value as string) ?? "all")}
              >
                <SelectTrigger id="status" className="min-h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button
                variant="hairline"
                className="min-h-11 w-full button-cap"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                  setCurrentPage(1);
                }}
              >
                Clear Filters
              </Button>
            </div>
          </div>
      </div>

      {/* Error Message */}
      {error && (
        <StatusMessage kind="error">
          <p>{error}</p>
          <button
            onClick={fetchBlogs}
            className="mt-2 micro-cap underline underline-offset-4"
          >
            Try again
          </button>
        </StatusMessage>
      )}

      {/* Blog List */}
      <div className="border-y border-border">
        {blogs.length > 0 ? (
          <ul className="divide-y divide-border">
            {blogs.map((blog) => (
              <li key={blog._id} className="py-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="truncate display-sm text-foreground">
                        {blog.title}
                      </h3>
                      <Badge variant={STATUS_BADGE[blog.status] ?? "neutral"}>
                        {blog.status.charAt(0).toUpperCase() + blog.status.slice(1)}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {blog.excerpt}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-4 micro-cap text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <EyeIcon className="size-3.5" aria-hidden />
                        {blog.views} views
                      </span>
                      <span className="flex items-center gap-1">
                        <HeartIcon className="size-3.5" aria-hidden />
                        {blog.likes} likes
                      </span>
                      <span className="flex items-center gap-1">
                        <ClockIcon className="size-3.5" aria-hidden />
                        {blog.readTime} min read
                      </span>
                      <span>
                        {blog.publishedAt
                          ? `Published ${new Date(blog.publishedAt).toLocaleDateString()}`
                          : `Created ${new Date(blog.createdAt).toLocaleDateString()}`}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {blog.tags.map((tag) => (
                        <Badge key={tag} variant="outline">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={blog.status}
                      onValueChange={(value) =>
                        handleStatusChange(blog._id, value as string)
                      }
                    >
                      <SelectTrigger size="sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">Draft</SelectItem>
                        <SelectItem value="published">Published</SelectItem>
                        <SelectItem value="archived">Archived</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="hairline"
                      size="sm"
                      render={<Link href={`/admin/blog/${blog._id}`} />}
                      aria-label={`Edit ${blog.title}`}
                    >
                      <PencilIcon className="size-3.5" aria-hidden />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(blog._id, blog.title)}
                      disabled={deleteLoading === blog._id}
                      aria-label={`Delete ${blog.title}`}
                    >
                      {deleteLoading === blog._id ? (
                        <span className="micro-cap">Deleting…</span>
                      ) : (
                        <>
                          <Trash2 className="size-3.5" aria-hidden />
                          Delete
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-16 text-center">
            <DocumentTextIcon className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <h3 className="mt-4 display-sm text-foreground">
              No blog posts
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Get started by creating a new blog post.
            </p>
            <div className="mt-6">
              <Button variant="cta" size="cta" render={<Link href="/admin/blog/new" />}>
                <PlusIcon className="size-3.5" aria-hidden />
                New Blog Post
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <p className="micro-cap text-muted-foreground">
            Showing{" "}
            <span className="font-medium text-foreground">
              {(currentPage - 1) * pagination.limit + 1}
            </span>{" "}
            to{" "}
            <span className="font-medium text-foreground">
              {Math.min(currentPage * pagination.limit, pagination.total)}
            </span>{" "}
            of <span className="font-medium text-foreground">{pagination.total}</span> results
          </p>
          <div className="flex gap-2">
            <Button
              variant="hairline"
              size="sm"
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={!pagination.hasPrevPage}
            >
              Previous
            </Button>
            <Button
              variant="hairline"
              size="sm"
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={!pagination.hasNextPage}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
