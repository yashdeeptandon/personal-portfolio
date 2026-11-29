"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlusIcon, MagnifyingGlassIcon, DocumentTextIcon, EyeIcon, ClockIcon, HeartIcon, StarIcon } from "@heroicons/react/24/outline";
import { Pencil } from "lucide-react";
import StatusMessage from "@/components/ui/StatusMessage";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Badge from "@/components/ui/Badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/Skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import BlogStatsStrip from "@/components/admin/blog/BlogStatsStrip";
import PostActionsMenu from "@/components/admin/blog/PostActionsMenu";
import { STATUS_BADGE, STATUS_LABEL } from "@/components/admin/blog/status";
import { adminBlogApi } from "@/lib/blog/admin-api";
import { formatDate, formatDateTime, labelize, readTimeLabel, timeAgo } from "@/lib/blog/format";
import type { AdminPostSummary, BlogStats, PaginationMeta, Taxonomy } from "@/types/blog";

const SORT_OPTIONS = [
  { value: "updatedAt", label: "Recently updated" },
  { value: "createdAt", label: "Newest" },
  { value: "publishedAt", label: "Recently published" },
  { value: "title", label: "Title A–Z" },
  { value: "views", label: "Most viewed" },
];

export default function BlogManagementPage() {
  return (
    <Suspense fallback={<div className="py-16"><StatusMessage kind="loading" title="Loading posts" /></div>}>
      <BlogManagement />
    </Suspense>
  );
}

function BlogManagement() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Filters live in the URL so they survive refreshes and are shareable.
  const filters = useMemo(
    () => ({
      q: searchParams.get("q") ?? "",
      status: searchParams.get("status") ?? "all",
      category: searchParams.get("category") ?? "all",
      tag: searchParams.get("tag") ?? "all",
      featured: searchParams.get("featured") === "true",
      sort: searchParams.get("sort") ?? "updatedAt",
      page: Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1),
    }),
    [searchParams]
  );

  const setFilters = useCallback(
    (patch: Partial<Record<keyof typeof filters, string | number | boolean>>, resetPage = true) => {
      const sp = new URLSearchParams(searchParams.toString());
      const next = { ...filters, ...patch, ...(resetPage ? { page: 1 } : {}) };
      const write = (k: string, v: string | number | boolean, dflt: string | number | boolean) =>
        v === dflt || v === "" ? sp.delete(k) : sp.set(k, String(v));
      write("q", next.q, "");
      write("status", next.status, "all");
      write("category", next.category, "all");
      write("tag", next.tag, "all");
      write("featured", next.featured, false);
      write("sort", next.sort, "updatedAt");
      write("page", next.page, 1);
      const qs = sp.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [filters, pathname, router, searchParams]
  );

  const [search, setSearch] = useState(filters.q);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => setSearch(filters.q), [filters.q]);
  const onSearch = (v: string) => {
    setSearch(v);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setFilters({ q: v.trim() }), 300);
  };

  const [posts, setPosts] = useState<AdminPostSummary[] | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [stats, setStats] = useState<BlogStats | null>(null);
  const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const fetchList = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      const res = await adminBlogApi.list({
        page: filters.page,
        limit: 20,
        q: filters.q || undefined,
        status: filters.status !== "all" ? filters.status : undefined,
        category: filters.category !== "all" ? filters.category : undefined,
        tag: filters.tag !== "all" ? filters.tag : undefined,
        featured: filters.featured || undefined,
        sort: filters.sort,
      });
      setPosts(res.data);
      setPagination(res.pagination ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load posts");
    } finally {
      setRefreshing(false);
    }
  }, [filters]);

  const fetchAside = useCallback(async () => {
    const [s, t] = await Promise.allSettled([adminBlogApi.stats(), adminBlogApi.taxonomy()]);
    if (s.status === "fulfilled") setStats(s.value);
    if (t.status === "fulfilled") setTaxonomy(t.value);
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);
  useEffect(() => {
    fetchAside();
  }, [fetchAside]);

  const refreshAll = () => {
    fetchList();
    fetchAside();
  };

  const hasFilters = filters.q || filters.status !== "all" || filters.category !== "all" || filters.tag !== "all" || filters.featured;

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="sm:flex sm:items-end sm:justify-between">
        <div>
          <p className="micro-cap text-muted-foreground">Admin / Content</p>
          <h1 className="mt-3 display-lg text-foreground">Blog</h1>
          <p className="mt-3 caption text-muted-foreground">Write, schedule and publish articles to your journal.</p>
        </div>
        <div className="mt-4 sm:mt-0">
          <Button variant="solid" size="cta" render={<Link href="/admin/blog/new" />}>
            <PlusIcon className="size-3.5" aria-hidden />
            New post
          </Button>
        </div>
      </div>

      <BlogStatsStrip stats={stats} />

      {/* Filters */}
      <div className="border-y border-border py-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-2 lg:col-span-2">
            <label htmlFor="search" className="micro-cap text-muted-foreground">Search</label>
            <div className="relative">
              <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input id="search" type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Title, slug or tag" className="min-h-11 pl-9" />
            </div>
          </div>
          <FilterSelect id="status" label="Status" value={filters.status} onChange={(v) => setFilters({ status: v })}
            options={[{ value: "all", label: "All statuses" }, ...(["draft", "scheduled", "published", "archived"] as const).map((s) => ({ value: s, label: STATUS_LABEL[s] }))]} />
          <FilterSelect id="category" label="Category" value={filters.category} onChange={(v) => setFilters({ category: v })}
            options={[{ value: "all", label: "All categories" }, ...(taxonomy?.categories.filter((c) => c.count > 0).map((c) => ({ value: c.name, label: `${labelize(c.name)} (${c.count})` })) ?? [])]} />
          <FilterSelect id="tag" label="Tag" value={filters.tag} onChange={(v) => setFilters({ tag: v })}
            options={[{ value: "all", label: "All tags" }, ...(taxonomy?.tags.slice(0, 40).map((t) => ({ value: t.name, label: `#${t.name} (${t.count})` })) ?? [])]} />
          <FilterSelect id="sort" label="Sort" value={filters.sort} onChange={(v) => setFilters({ sort: v })} options={SORT_OPTIONS} />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-3 micro-cap text-muted-foreground">
            <Switch size="sm" checked={filters.featured} onCheckedChange={(v) => setFilters({ featured: Boolean(v) })} />
            Featured only
          </label>
          {hasFilters && (
            <button type="button" onClick={() => { setSearch(""); setFilters({ q: "", status: "all", category: "all", tag: "all", featured: false, sort: "updatedAt" }); }} className="micro-cap text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <StatusMessage kind="error">
          <p>{error}</p>
          <button onClick={fetchList} className="mt-2 micro-cap underline underline-offset-4">Try again</button>
        </StatusMessage>
      )}

      {/* List */}
      <div className={`border-y border-border transition-opacity ${refreshing && posts ? "opacity-60" : ""}`} aria-busy={refreshing}>
        {posts === null ? (
          <ul className="divide-y divide-border" aria-label="Loading posts">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="flex gap-6 py-6">
                <Skeleton className="hidden size-16 shrink-0 sm:block" />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </li>
            ))}
          </ul>
        ) : posts.length === 0 ? (
          <div className="py-16 text-center">
            <DocumentTextIcon className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <h3 className="mt-4 display-sm text-foreground">{hasFilters ? "No posts match" : "No posts yet"}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasFilters ? "Try loosening the filters above." : "Start your first article — drafts autosave as you type."}
            </p>
            {!hasFilters && (
              <div className="mt-6">
                <Button variant="cta" size="cta" render={<Link href="/admin/blog/new" />}>
                  <PlusIcon className="size-3.5" aria-hidden />
                  New post
                </Button>
              </div>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {posts.map((post) => (
              <PostRow key={post.id} post={post} onChanged={refreshAll} />
            ))}
          </ul>
        )}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <p className="micro-cap text-muted-foreground">
            Showing <span className="text-foreground">{(pagination.page - 1) * pagination.limit + 1}</span>–
            <span className="text-foreground">{Math.min(pagination.page * pagination.limit, pagination.total)}</span> of{" "}
            <span className="text-foreground">{pagination.total}</span>
          </p>
          <div className="flex gap-2">
            <Button variant="hairline" size="sm" onClick={() => setFilters({ page: pagination.page - 1 }, false)} disabled={!pagination.hasPrevPage}>Previous</Button>
            <Button variant="hairline" size="sm" onClick={() => setFilters({ page: pagination.page + 1 }, false)} disabled={!pagination.hasNextPage}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterSelect({ id, label, value, onChange, options }: { id: string; label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="micro-cap text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={(v) => onChange((v as string) ?? "all")}>
        <SelectTrigger id={id} className="min-h-11 w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function PostRow({ post, onChanged }: { post: AdminPostSummary; onChanged: () => void }) {
  const dateLabel =
    post.status === "scheduled" && post.scheduledFor
      ? `Scheduled ${formatDateTime(post.scheduledFor)}`
      : post.publishedAt
        ? `Published ${formatDate(post.publishedAt)}`
        : `Created ${formatDate(post.createdAt)}`;

  return (
    <li className="py-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-1 gap-5">
          <Link href={`/admin/blog/${post.id}`} className="relative hidden size-16 shrink-0 overflow-hidden border border-border bg-surface sm:block" aria-hidden tabIndex={-1}>
            {post.coverImage ? (
              <Image src={post.coverImage.url} alt="" fill sizes="64px" className="object-cover grayscale" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center micro-cap text-ink-mute">—</span>
            )}
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/admin/blog/${post.id}`} className="truncate display-sm text-foreground underline-offset-4 hover:underline">
                {post.title || "Untitled"}
              </Link>
              <Badge variant={STATUS_BADGE[post.status]}>{STATUS_LABEL[post.status]}</Badge>
              {post.featured && (
                <Badge variant="solid"><StarIcon className="size-3" aria-hidden /> Featured</Badge>
              )}
              {post.hasUnsavedDraft && post.status === "published" && <Badge variant="warning">Unsaved edits</Badge>}
            </div>
            {post.excerpt && <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{post.excerpt}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 micro-cap text-muted-foreground">
              {post.category && <span className="text-foreground">{labelize(post.category)}</span>}
              <span>{dateLabel}</span>
              <span>Updated {timeAgo(post.updatedAt)}</span>
              <span className="inline-flex items-center gap-1"><ClockIcon className="size-3.5" aria-hidden />{readTimeLabel(post.readTime)}</span>
              <span className="inline-flex items-center gap-1"><EyeIcon className="size-3.5" aria-hidden />{post.views}</span>
              <span className="inline-flex items-center gap-1"><HeartIcon className="size-3.5" aria-hidden />{post.likes}</span>
              {post.tags.length > 0 && (
                <span className="text-ink-mute">
                  {post.tags.slice(0, 3).map((t) => `#${t}`).join(" ")}
                  {post.tags.length > 3 ? ` +${post.tags.length - 3}` : ""}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="hairline" size="sm" render={<Link href={`/admin/blog/${post.id}`} />} aria-label={`Edit ${post.title || "Untitled"}`}>
            <Pencil className="size-3.5" aria-hidden /> Edit
          </Button>
          <PostActionsMenu post={post} onChanged={onChanged} />
        </div>
      </div>
    </li>
  );
}
