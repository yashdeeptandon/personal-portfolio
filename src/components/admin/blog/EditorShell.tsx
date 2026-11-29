"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Cloud,
  CloudOff,
  Eye,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  RefreshCw,
  Save,
  Send,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Badge from "@/components/ui/Badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/Skeleton";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminBlogApi, ApiError, type PostPatch } from "@/lib/blog/admin-api";
import { formatDateTime, labelize, readTimeLabel, timeAgo } from "@/lib/blog/format";
import { isEmptyDoc } from "@/lib/blog/content";
import { SITE_URL } from "@/lib/site";
import type { AdminPost, BlogSeo, BlogStats, CoverImage, Taxonomy } from "@/types/blog";
import { STATUS_BADGE, STATUS_LABEL } from "./status";
import { useAutosave, type AutosaveStatus } from "./useAutosave";
import PublishDialog from "./PublishDialog";
import { previewHref } from "./PostActionsMenu";
import RailSection, { Field, inputCls, textareaCls } from "./rail/RailSection";
import SlugField from "./rail/SlugField";
import CoverImageField from "./rail/CoverImageField";
import TagInput from "./rail/TagInput";
import SeoPanel from "./rail/SeoPanel";
import type { EditorStats } from "./editor/BlogEditor";

const BlogEditor = dynamic(() => import("./editor/BlogEditor"), {
  ssr: false,
  loading: () => (
    <div className="space-y-4 py-2" aria-busy="true" aria-label="Loading editor">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className={`h-4 ${i % 3 === 2 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  ),
});

interface FormState {
  title: string;
  subtitle: string;
  excerpt: string;
  category: string;
  tags: string[];
  featured: boolean;
  coverImage: CoverImage | null;
  seo: BlogSeo;
  draftJson: JSONContent | null;
}

const fromPost = (p: AdminPost): FormState => ({
  title: p.title,
  subtitle: p.subtitle ?? "",
  excerpt: p.excerpt,
  category: p.category,
  tags: p.tags,
  featured: p.featured,
  coverImage: p.coverImage ?? null,
  seo: p.seo,
  draftJson: p.draftJson ?? p.contentJson,
});

const localKey = (id: string) => `blog-draft:${id}`;

function useAutoResize(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return ref;
}

function computeBlockers(form: FormState): string[] {
  const b: string[] = [];
  if (!form.title.trim() || form.title.trim() === "Untitled post") b.push("Add a title");
  if (isEmptyDoc(form.draftJson)) b.push("Write some content");
  if (form.excerpt.trim().length < 20) b.push("Add an excerpt (at least 20 characters)");
  if (!form.category.trim()) b.push("Choose a category");
  if (form.coverImage?.url && !form.coverImage.alt.trim()) b.push("Add alt text for the cover image");
  return b;
}

function SaveIndicator({ status, lastSavedAt, error, onRetry }: { status: AutosaveStatus; lastSavedAt: number | null; error: string | null; onRetry: () => void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  const base = "inline-flex items-center gap-2 micro-cap";
  switch (status) {
    case "saving":
      return <span className={`${base} text-muted-foreground`}><Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving…</span>;
    case "dirty":
      return <span className={`${base} text-muted-foreground`}><span aria-hidden className="block size-2 border border-foreground" /> Unsaved changes</span>;
    case "saved":
      return <span className={`${base} text-muted-foreground`}><Check className="size-3.5" aria-hidden /> Saved {lastSavedAt ? timeAgo(new Date(lastSavedAt)) : ""}</span>;
    case "offline":
      return <span className={`${base} text-foreground`}><CloudOff className="size-3.5" aria-hidden /> Offline — will retry</span>;
    case "error":
      return (
        <button type="button" onClick={onRetry} className={`${base} text-foreground underline underline-offset-4`} title={error ?? undefined}>
          <AlertTriangle className="size-3.5" aria-hidden /> Save failed — retry
        </button>
      );
    case "conflict":
      return <span className={`${base} text-foreground`}><AlertTriangle className="size-3.5" aria-hidden /> Edited elsewhere</span>;
    default:
      return <span className={`${base} text-ink-mute`}><Cloud className="size-3.5" aria-hidden /> All changes saved</span>;
  }
}

export default function EditorShell({ initialPost, isNew = false }: { initialPost: AdminPost; isNew?: boolean }) {
  const router = useRouter();
  const [post, setPost] = useState<AdminPost>(initialPost);
  const [form, setForm] = useState<FormState>(() => fromPost(initialPost));
  const [editorKey, setEditorKey] = useState(0);
  const [stats, setStats] = useState<EditorStats>({ words: initialPost.wordCount, characters: 0 });
  const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null);
  const [blogStats, setBlogStats] = useState<BlogStats | null>(null);
  const [focus, setFocus] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [restore, setRestore] = useState<{ form: FormState; savedAt: number } | null>(null);
  const [customCategory, setCustomCategory] = useState(false);
  const versionRef = useRef(initialPost.version);

  // ── Autosave ──────────────────────────────────────────────────────────
  const autosave = useAutosave<PostPatch>({
    delay: 1500,
    save: async (patch, { keepalive }) => {
      const res = await adminBlogApi.patch(post.id, { ...patch, version: versionRef.current }, { keepalive });
      versionRef.current = res.version;
      setPost(res);
      try {
        localStorage.removeItem(localKey(post.id));
      } catch {}
    },
  });

  const update = useCallback(
    (patch: Partial<FormState>) => {
      setForm((f) => ({ ...f, ...patch }));
      autosave.queue(patch as PostPatch);
    },
    [autosave]
  );

  // ── Local mirror for crash recovery ──────────────────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(localKey(initialPost.id));
      if (!raw) return;
      const saved = JSON.parse(raw) as { form: FormState; savedAt: number };
      const serverTime = new Date(initialPost.updatedAt).getTime();
      if (saved.savedAt > serverTime + 2000 && JSON.stringify(saved.form) !== JSON.stringify(fromPost(initialPost))) {
        setRestore(saved);
      } else {
        localStorage.removeItem(localKey(initialPost.id));
      }
    } catch {}
  }, [initialPost]);

  useEffect(() => {
    if (!autosave.hasPending) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(localKey(post.id), JSON.stringify({ form, savedAt: Date.now() }));
      } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [form, autosave.hasPending, post.id]);

  // ── Side data ─────────────────────────────────────────────────────────
  useEffect(() => {
    adminBlogApi.taxonomy().then(setTaxonomy).catch(() => {});
    adminBlogApi.stats().then(setBlogStats).catch(() => {});
  }, []);

  // ── Focus mode ────────────────────────────────────────────────────────
  useEffect(() => {
    if (focus) document.documentElement.setAttribute("data-editor-focus", "1");
    else document.documentElement.removeAttribute("data-editor-focus");
    return () => document.documentElement.removeAttribute("data-editor-focus");
  }, [focus]);
  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[role=dialog]")) setFocus(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);

  // ── Actions ───────────────────────────────────────────────────────────
  const applyServer = (p: AdminPost) => {
    versionRef.current = p.version;
    setPost(p);
  };

  const run = async (label: string, fn: () => Promise<AdminPost | void>, success?: string) => {
    setBusy(label);
    try {
      const ok = await autosave.flush();
      if (!ok && autosave.status === "conflict") throw new ApiError("Resolve the conflict first", 409);
      const res = await fn();
      if (res) applyServer(res);
      if (success) toast.success(success);
      return true;
    } catch (e) {
      const err = e as ApiError;
      const blockers = (err.data as { blockers?: string[] } | undefined)?.blockers;
      toast.error(`${label} failed`, { description: blockers?.length ? blockers.join(" · ") : err.message });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const saveNow = () => run("Save", () => adminBlogApi.save(post.id), post.status === "published" ? "Live post updated" : "Draft saved");
  const unpublish = () => run("Unpublish", () => adminBlogApi.unpublish(post.id), "Post unpublished — it is now a draft");
  const archive = () => run("Archive", () => adminBlogApi.unpublish(post.id, true), "Post archived");
  const publishNow = () => run("Publish", () => adminBlogApi.publish(post.id), "Published");
  const duplicate = () =>
    run("Duplicate", async () => {
      const copy = await adminBlogApi.duplicate(post.id);
      router.push(`/admin/blog/${copy.id}`);
    }, "Draft copy created");
  const remove = () =>
    run("Delete", async () => {
      await adminBlogApi.remove(post.id);
      try {
        localStorage.removeItem(localKey(post.id));
      } catch {}
      router.push("/admin/blog");
    }, "Post deleted");

  const preview = async () => {
    await autosave.flush();
    window.open(previewHref(post), "_blank", "noopener");
  };

  const reloadFromServer = async () => {
    const fresh = await adminBlogApi.get(post.id);
    applyServer(fresh);
    setForm(fromPost(fresh));
    setEditorKey((k) => k + 1);
    toast.message("Reloaded the latest version");
  };

  const commitSlug = async (slug: string) => {
    await autosave.flush();
    try {
      const res = await adminBlogApi.patch(post.id, { slug, version: versionRef.current });
      applyServer(res);
      toast.success(`URL set to /blog/${res.slug}`);
    } catch (e) {
      toast.error("Could not change URL", { description: (e as Error).message });
    }
  };

  const onPublishConfirm = async ({ mode, scheduledFor, notify }: { mode: "now" | "schedule"; scheduledFor?: string; notify: boolean }) => {
    setBusy("Publish");
    try {
      await autosave.flush();
      const res =
        mode === "now"
          ? await adminBlogApi.publish(post.id, { notifySubscribers: notify })
          : await adminBlogApi.schedule(post.id, { scheduledFor: scheduledFor!, notifySubscribers: notify });
      applyServer(res);
      setPublishOpen(false);
      toast.success(mode === "now" ? "Published — your article is live" : `Scheduled for ${formatDateTime(res.scheduledFor)}`, {
        action: mode === "now" ? { label: "View", onClick: () => window.open(`/blog/${res.slug}`, "_blank", "noopener") } : undefined,
      });
    } finally {
      setBusy(null);
    }
  };

  // ── Derived ───────────────────────────────────────────────────────────
  const blockers = useMemo(() => computeBlockers(form), [form]);
  const isLive = post.status === "published";
  const readTime = Math.max(stats.words > 0 ? Math.round(stats.words / 200) : 0, stats.words > 0 ? 1 : 0);
  const titleRef = useAutoResize(form.title);
  const subtitleRef = useAutoResize(form.subtitle);
  const categoryOptions = useMemo(() => {
    const names = new Set((taxonomy?.categories ?? []).map((c) => c.name));
    if (form.category) names.add(form.category);
    return [...names].sort();
  }, [taxonomy, form.category]);

  const primaryAction = isLive ? (
    <Button variant="solid" size="cta" onClick={saveNow} disabled={busy !== null}>
      <Save aria-hidden /> Update
    </Button>
  ) : post.status === "scheduled" ? (
    <Button variant="solid" size="cta" onClick={() => setPublishOpen(true)} disabled={busy !== null}>
      <CalendarClock aria-hidden /> Reschedule
    </Button>
  ) : (
    <Button variant="solid" size="cta" onClick={() => setPublishOpen(true)} disabled={busy !== null}>
      <Send aria-hidden /> Publish
    </Button>
  );

  return (
    <div className={focus ? "-my-8 md:-my-12" : ""}>
      {/* Conflict / restore banners */}
      {autosave.status === "conflict" && (
        <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-foreground px-4 py-3 text-sm">
          <span>This post was changed in another tab or window. Reload to pick up the latest version — your unsaved edits here will be lost.</span>
          <Button variant="hairline" size="sm" onClick={reloadFromServer}>
            <RefreshCw aria-hidden /> Reload
          </Button>
        </div>
      )}
      {restore && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-dashed border-foreground px-4 py-3 text-sm">
          <span>Found unsaved changes from {timeAgo(new Date(restore.savedAt))} on this device. Restore them?</span>
          <div className="flex gap-2">
            <Button
              variant="solid"
              size="sm"
              onClick={() => {
                setForm(restore.form);
                autosave.queue(restore.form as PostPatch);
                setEditorKey((k) => k + 1);
                setRestore(null);
              }}
            >
              Restore
            </Button>
            <Button
              variant="hairline"
              size="sm"
              onClick={() => {
                try {
                  localStorage.removeItem(localKey(post.id));
                } catch {}
                setRestore(null);
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="sticky top-0 z-30 -mx-4 mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
        <Link href="/admin/blog" className="inline-flex min-h-9 items-center gap-2 micro-cap text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden /> Posts
        </Link>
        <span aria-hidden className="hidden h-4 w-px bg-border sm:block" />
        <Badge variant={STATUS_BADGE[post.status]}>{STATUS_LABEL[post.status]}</Badge>
        {post.status === "scheduled" && post.scheduledFor && <span className="micro-cap text-muted-foreground">{formatDateTime(post.scheduledFor)}</span>}
        <SaveIndicator status={autosave.status} lastSavedAt={autosave.lastSavedAt} error={autosave.error} onRetry={autosave.retry} />
        <span className="ml-auto hidden micro-cap text-ink-mute tabular-nums md:inline">
          {stats.words.toLocaleString()} words · {readTimeLabel(readTime)}
        </span>
        <div className="flex items-center gap-2">
          <Button variant="hairline" size="sm" onClick={() => setFocus((f) => !f)} aria-pressed={focus} title={focus ? "Exit focus mode (Esc)" : "Focus mode"}>
            {focus ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
            <span className="hidden lg:inline">{focus ? "Exit focus" : "Focus"}</span>
          </Button>
          <Button variant="hairline" size="sm" onClick={preview}>
            <Eye aria-hidden /> <span className="hidden sm:inline">Preview</span>
          </Button>
          <Button variant="hairline" size="sm" onClick={() => setRailOpen((o) => !o)} className="lg:hidden" aria-expanded={railOpen}>
            Details
          </Button>
          {primaryAction}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="hairline" size="icon-sm" aria-label="More actions" />}>
              <MoreHorizontal className="size-3.5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              {!isLive && <DropdownMenuItem onClick={saveNow}><Save aria-hidden /> Save draft (⌘S)</DropdownMenuItem>}
              {post.status === "scheduled" && <DropdownMenuItem onClick={publishNow}><Send aria-hidden /> Publish now</DropdownMenuItem>}
              {(isLive || post.status === "scheduled") && <DropdownMenuItem onClick={unpublish}>Unpublish → draft</DropdownMenuItem>}
              <DropdownMenuItem onClick={duplicate}>Duplicate</DropdownMenuItem>
              {post.status !== "archived" && <DropdownMenuItem onClick={archive}>Archive</DropdownMenuItem>}
              {isLive && <DropdownMenuItem onClick={() => window.open(`/blog/${post.slug}`, "_blank", "noopener")}>View live page</DropdownMenuItem>}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className={`grid grid-cols-1 gap-10 ${focus ? "" : "lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
        {/* Writing surface */}
        <div className={`mx-auto w-full ${focus ? "max-w-[760px]" : "max-w-[760px] lg:mx-0"}`}>
          <textarea
            ref={titleRef}
            value={form.title}
            onChange={(e) => update({ title: e.target.value.replace(/\n/g, "") })}
            onFocus={(e) => {
              if (isNew && e.target.value === "Untitled post") e.target.select();
            }}
            placeholder="Title"
            rows={1}
            maxLength={200}
            aria-label="Title"
            autoFocus={isNew}
            className="w-full resize-none overflow-hidden bg-transparent display-lg text-foreground placeholder:text-ink-mute focus:outline-none"
          />
          <textarea
            ref={subtitleRef}
            value={form.subtitle}
            onChange={(e) => update({ subtitle: e.target.value.replace(/\n/g, "") })}
            placeholder="Add a subtitle (optional)"
            rows={1}
            maxLength={300}
            aria-label="Subtitle"
            className="mt-4 w-full resize-none overflow-hidden bg-transparent body-lg text-muted-foreground placeholder:text-ink-mute focus:text-foreground focus:outline-none"
          />
          <div className="mt-8 border-t border-border pt-8">
            <BlogEditor
              key={editorKey}
              initialContent={form.draftJson}
              onChange={(json) => update({ draftJson: json })}
              onStats={setStats}
              onRequestSave={saveNow}
              onRequestPublish={() => (isLive ? saveNow() : setPublishOpen(true))}
            />
          </div>
          <p className="mt-6 border-t border-border pt-4 micro-cap text-ink-mute">
            Type <kbd className="border border-border px-1">/</kbd> for blocks · Select text to format · ⌘K link · ⌘S save · ⌘↵ {isLive ? "update" : "publish"}
          </p>
        </div>

        {/* Rail */}
        {!focus && (
          <aside className={`${railOpen ? "block" : "hidden"} space-y-4 lg:block`} aria-label="Post settings">
            <RailSection title="Publishing" hint={post.publishedAt ? `Published ${formatDateTime(post.publishedAt)}` : undefined}>
              <label className="flex items-center justify-between gap-3">
                <span>
                  <span className="block text-sm text-foreground">Featured</span>
                  <span className="block caption text-ink-mute">Lead story on the journal page.</span>
                </span>
                <Switch checked={form.featured} onCheckedChange={(v) => update({ featured: Boolean(v) })} />
              </label>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 caption text-muted-foreground">
                <dt>Author</dt><dd className="text-foreground">{post.author}</dd>
                <dt>Created</dt><dd className="text-foreground">{formatDateTime(post.createdAt)}</dd>
                <dt>Updated</dt><dd className="text-foreground">{timeAgo(post.updatedAt)}</dd>
                {isLive && (<><dt>Views</dt><dd className="text-foreground">{post.views}</dd><dt>Likes</dt><dd className="text-foreground">{post.likes}</dd></>)}
              </dl>
            </RailSection>

            <RailSection title="URL">
              <SlugField postId={post.id} slug={post.slug} title={form.title} locked={post.slugLocked} isPublished={isLive} previousSlugs={post.previousSlugs} onCommit={commitSlug} />
            </RailSection>

            <RailSection title="Summary" hint={`${form.excerpt.length}/500`}>
              <Field label="Excerpt" htmlFor="excerpt" hint="Shown in lists, search results and social cards. Minimum 20 characters.">
                <textarea id="excerpt" value={form.excerpt} maxLength={500} rows={4} onChange={(e) => update({ excerpt: e.target.value })} placeholder="One or two sentences that make someone want to read on." className={textareaCls} />
              </Field>
            </RailSection>

            <RailSection title="Cover image">
              <CoverImageField value={form.coverImage} onChange={(coverImage) => update({ coverImage })} />
            </RailSection>

            <RailSection title="Organisation">
              <Field label="Category" htmlFor="category">
                {customCategory ? (
                  <div className="flex gap-2">
                    <input id="category" autoFocus value={form.category} onChange={(e) => update({ category: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-") })} placeholder="new-category" className={inputCls} />
                    <Button variant="hairline" size="sm" className="h-10" onClick={() => setCustomCategory(false)}>Done</Button>
                  </div>
                ) : (
                  <Select value={form.category || "__none"} onValueChange={(v) => (v === "__new" ? setCustomCategory(true) : update({ category: v === "__none" ? "" : (v as string) }))}>
                    <SelectTrigger id="category" className="min-h-10 w-full"><SelectValue placeholder="Choose a category" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">— None —</SelectItem>
                      {categoryOptions.map((c) => (<SelectItem key={c} value={c}>{labelize(c)}</SelectItem>))}
                      <SelectItem value="__new">+ New category…</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </Field>
              <Field label="Tags" htmlFor="tags" counter={`${form.tags.length}/15`}>
                <TagInput id="tags" value={form.tags} onChange={(tags) => update({ tags })} suggestions={(taxonomy?.tags ?? []).map((t) => t.name)} />
              </Field>
            </RailSection>

            <RailSection title="SEO" defaultOpen={false}>
              <SeoPanel seo={form.seo} onChange={(seo) => update({ seo })} fallbackTitle={form.title} fallbackDescription={form.excerpt} slug={post.slug} siteUrl={SITE_URL} />
            </RailSection>
          </aside>
        )}
      </div>

      <PublishDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        blockers={blockers}
        subscriberCount={blogStats?.subscribers ?? null}
        alreadyNotified={Boolean(post.notifiedAt)}
        isScheduled={post.status === "scheduled"}
        initialScheduledFor={post.scheduledFor}
        busy={busy === "Publish"}
        onConfirm={onPublishConfirm}
      />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post?</AlertDialogTitle>
            <AlertDialogDescription>
              {isLive ? "It is live right now. Deleting breaks its public URL permanently — consider unpublishing instead." : "This permanently removes the post and its draft."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>Delete post</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
