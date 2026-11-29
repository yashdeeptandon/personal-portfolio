"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lock, RefreshCw, X } from "lucide-react";
import { adminBlogApi } from "@/lib/blog/admin-api";
import { isValidSlug, slugify } from "@/lib/blog/slug";
import { inputCls } from "./RailSection";

interface Props {
  postId: string;
  slug: string;
  title: string;
  locked: boolean;
  isPublished: boolean;
  previousSlugs: string[];
  onCommit: (slug: string) => Promise<void> | void;
}

type Check = { state: "idle" } | { state: "checking" } | { state: "ok" } | { state: "taken"; suggestion: string | null } | { state: "invalid" };

export default function SlugField({ postId, slug, title, locked, isPublished, previousSlugs, onCommit }: Props) {
  const [draft, setDraft] = useState(slug);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraft(slug);
    setCheck({ state: "idle" });
  }, [slug]);

  const normalized = slugify(draft);
  const dirty = normalized !== slug && normalized.length > 0;

  useEffect(() => {
    if (!dirty) {
      setCheck({ state: "idle" });
      return;
    }
    if (!isValidSlug(normalized)) {
      setCheck({ state: "invalid" });
      return;
    }
    setCheck({ state: "checking" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const res = await adminBlogApi.slugCheck(normalized, postId);
        setCheck(res.available ? { state: "ok" } : { state: "taken", suggestion: res.suggestion });
      } catch {
        setCheck({ state: "idle" });
      }
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [dirty, normalized, postId]);

  const commit = async (value = normalized) => {
    if (!value || value === slug || !isValidSlug(value)) return;
    setSaving(true);
    try {
      await onCommit(value);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor="slug" className="micro-cap text-muted-foreground">
          URL
        </label>
        <span className="inline-flex items-center gap-1.5 micro-cap text-ink-mute">
          {locked ? (
            <>
              <Lock className="size-3" aria-hidden /> Locked
            </>
          ) : (
            "Follows title"
          )}
        </span>
      </div>
      <div className="flex items-stretch">
        <span className="flex items-center border border-r-0 border-input px-2.5 micro-cap text-ink-mute">/blog/</span>
        <input
          id="slug"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => dirty && check.state === "ok" && commit()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (check.state === "ok") commit();
            } else if (e.key === "Escape") {
              setDraft(slug);
            }
          }}
          spellCheck={false}
          autoComplete="off"
          className={`${inputCls} font-mono text-[0.8125rem]`}
          aria-describedby="slug-status"
        />
        {!locked && title && (
          <button
            type="button"
            title="Regenerate from title"
            aria-label="Regenerate slug from title"
            onClick={() => {
              const next = slugify(title);
              setDraft(next);
              if (next !== slug) void commit(next);
            }}
            className="flex w-10 items-center justify-center border border-l-0 border-input text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            <RefreshCw className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      <p id="slug-status" className="flex min-h-4 items-center gap-1.5 micro-cap" aria-live="polite">
        {saving && <span className="text-muted-foreground">Saving…</span>}
        {!saving && check.state === "checking" && <span className="text-muted-foreground">Checking…</span>}
        {!saving && check.state === "ok" && (
          <span className="inline-flex items-center gap-1 text-foreground">
            <Check className="size-3" aria-hidden /> Available — press Enter to apply
          </span>
        )}
        {!saving && check.state === "invalid" && (
          <span className="inline-flex items-center gap-1 text-foreground">
            <X className="size-3" aria-hidden /> Lowercase letters, numbers and hyphens only (3–120)
          </span>
        )}
        {!saving && check.state === "taken" && (
          <span className="inline-flex items-center gap-1 text-foreground">
            <X className="size-3" aria-hidden /> Taken.
            {check.suggestion && (
              <button type="button" className="underline underline-offset-2" onClick={() => setDraft(check.suggestion!)}>
                Use {check.suggestion}
              </button>
            )}
          </span>
        )}
      </p>
      {isPublished && dirty && check.state === "ok" && (
        <p className="caption text-ink-mute">The old URL will permanently redirect to the new one.</p>
      )}
      {previousSlugs.length > 0 && (
        <p className="caption text-ink-mute">
          Redirects from: {previousSlugs.map((s) => `/blog/${s}`).join(", ")}
        </p>
      )}
    </div>
  );
}
