"use client";

import { Switch } from "@/components/ui/switch";
import type { BlogSeo } from "@/types/blog";
import { SITE_NAME } from "@/lib/site";
import TagInput from "./TagInput";
import { Field, inputCls, textareaCls } from "./RailSection";

interface Props {
  seo: BlogSeo;
  onChange: (seo: BlogSeo) => void;
  fallbackTitle: string;
  fallbackDescription: string;
  slug: string;
  siteUrl: string;
}

export default function SeoPanel({ seo, onChange, fallbackTitle, fallbackDescription, slug, siteUrl }: Props) {
  const title = seo.metaTitle || fallbackTitle || "Untitled";
  const description = seo.metaDescription || fallbackDescription || "";
  const set = (patch: Partial<BlogSeo>) => onChange({ ...seo, ...patch });

  return (
    <div className="space-y-5">
      {/* Snippet preview */}
      <div className="border border-border p-3" aria-label="Search preview">
        <p className="truncate micro-cap text-ink-mute">
          {siteUrl.replace(/^https?:\/\//, "")} › blog › {slug || "…"}
        </p>
        <p className="mt-1 truncate text-sm text-foreground underline underline-offset-2">
          {title} | {SITE_NAME}
        </p>
        <p className="mt-1 line-clamp-2 caption text-muted-foreground">{description || "Add an excerpt or meta description to control this snippet."}</p>
      </div>

      <Field label="Meta title" htmlFor="seo-title" counter={`${(seo.metaTitle ?? "").length}/70`} hint="Leave empty to use the post title.">
        <input id="seo-title" value={seo.metaTitle ?? ""} maxLength={70} placeholder={fallbackTitle} onChange={(e) => set({ metaTitle: e.target.value })} className={inputCls} />
      </Field>
      <Field label="Meta description" htmlFor="seo-desc" counter={`${(seo.metaDescription ?? "").length}/200`} hint="Leave empty to use the excerpt. 120–160 characters is the sweet spot.">
        <textarea id="seo-desc" value={seo.metaDescription ?? ""} maxLength={200} rows={3} placeholder={fallbackDescription} onChange={(e) => set({ metaDescription: e.target.value })} className={textareaCls} />
      </Field>
      <Field label="Keywords" htmlFor="seo-keywords">
        <TagInput id="seo-keywords" value={seo.keywords ?? []} onChange={(keywords) => set({ keywords })} placeholder="Add a keyword" />
      </Field>
      <Field label="Canonical URL" htmlFor="seo-canonical" hint="Only when this article was first published elsewhere.">
        <input id="seo-canonical" type="url" value={seo.canonicalUrl ?? ""} placeholder="https://" onChange={(e) => set({ canonicalUrl: e.target.value })} className={inputCls} />
      </Field>
      <Field label="Social image override" htmlFor="seo-og" hint="Defaults to the cover image, then to a generated card.">
        <input id="seo-og" type="url" value={seo.ogImage ?? ""} placeholder="https://" onChange={(e) => set({ ogImage: e.target.value })} className={inputCls} />
      </Field>
      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block text-sm text-foreground">Hide from search engines</span>
          <span className="block caption text-ink-mute">Adds noindex. The page stays reachable by URL.</span>
        </span>
        <Switch checked={Boolean(seo.noIndex)} onCheckedChange={(v) => set({ noIndex: Boolean(v) })} />
      </label>
    </div>
  );
}
