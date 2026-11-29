/**
 * Blog domain types shared by the model, API routes, admin UI and public pages.
 *
 * Content model: the TipTap JSON document (`contentJson`) is the source of
 * truth. Everything else about the body (`contentHtml`, `contentText`, `toc`,
 * `wordCount`, `readTime`) is derived server-side by `deriveContent()` when a
 * draft is promoted (save / publish / schedule). Autosave only ever touches
 * `draftJson`, so a published post can be edited without exposing half-written
 * changes.
 */

import type { JSONContent } from "@tiptap/core";

export type BlogStatus = "draft" | "scheduled" | "published" | "archived";

export const BLOG_STATUSES: readonly BlogStatus[] = [
  "draft",
  "scheduled",
  "published",
  "archived",
] as const;

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3 | 4;
}

export interface CoverImage {
  url: string;
  alt: string;
  caption?: string;
}

export interface BlogSeo {
  metaTitle?: string;
  metaDescription?: string;
  keywords?: string[];
  canonicalUrl?: string;
  ogImage?: string;
  noIndex?: boolean;
}

/** Everything a derived body carries. */
export interface DerivedContent {
  html: string;
  text: string;
  wordCount: number;
  readTime: number;
  toc: TocItem[];
  imageCount: number;
}

/** Fields shared by list rows and full posts on the public site. */
export interface PublicPostSummary {
  id: string;
  title: string;
  subtitle?: string;
  slug: string;
  excerpt: string;
  coverImage?: CoverImage;
  category: string;
  tags: string[];
  author: string;
  featured: boolean;
  readTime: number;
  wordCount: number;
  views: number;
  likes: number;
  publishedAt: string; // ISO
  updatedAt: string; // ISO
}

export interface PublicPost extends PublicPostSummary {
  contentHtml: string;
  toc: TocItem[];
  seo: BlogSeo;
  /** Present only in admin preview of non-published posts. */
  status?: BlogStatus;
}

/** Shape returned by the admin API (list rows). */
export interface AdminPostSummary {
  id: string;
  title: string;
  subtitle?: string;
  slug: string;
  excerpt: string;
  coverImage?: CoverImage;
  category: string;
  tags: string[];
  status: BlogStatus;
  featured: boolean;
  readTime: number;
  wordCount: number;
  views: number;
  likes: number;
  publishedAt?: string;
  scheduledFor?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  hasUnsavedDraft: boolean;
}

/** Full admin document for the editor. */
export interface AdminPost extends AdminPostSummary {
  author: string;
  contentJson: JSONContent | null;
  draftJson: JSONContent | null;
  toc: TocItem[];
  seo: BlogSeo;
  previousSlugs: string[];
  slugLocked: boolean;
  notifiedAt?: string;
}

export interface BlogStats {
  total: number;
  published: number;
  drafts: number;
  scheduled: number;
  archived: number;
  totalViews: number;
  totalLikes: number;
  subscribers: number;
  recentlyUpdated: AdminPostSummary[];
}

export interface TaxonomyEntry {
  name: string;
  count: number;
}

export interface Taxonomy {
  categories: TaxonomyEntry[];
  tags: TaxonomyEntry[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  prevPage: number | null;
}

export interface PublicListResult {
  posts: PublicPostSummary[];
  pagination: PaginationMeta;
}

export type PublicSort = "newest" | "oldest" | "popular";
