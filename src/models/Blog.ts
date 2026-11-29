import mongoose, { Schema, type Model } from "mongoose";
import type { IBlog } from "@/types";
import { BLOG_STATUSES } from "@/types/blog";
import { ensureUniqueSlug, slugify } from "@/lib/blog/slug";

/**
 * Blog post.
 *
 * `contentJson` (TipTap document) is the source of truth for the body;
 * `contentHtml` / `contentText` / `toc` / `wordCount` / `readTime` are derived
 * from it by `deriveContent()` whenever a draft is promoted. `draftJson` holds
 * autosaved, not-yet-promoted edits and is never exposed publicly.
 *
 * The legacy `content` (HTML string) field is kept optional so existing
 * documents still load; new posts never write it.
 */
const BlogSchema = new Schema<IBlog>(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    subtitle: { type: String, trim: true, maxlength: 300 },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    previousSlugs: { type: [String], default: [], index: true },
    slugLocked: { type: Boolean, default: false },

    // Body
    contentJson: { type: Schema.Types.Mixed, default: null },
    draftJson: { type: Schema.Types.Mixed, default: null },
    contentHtml: { type: String, default: "" },
    contentText: { type: String, default: "" },
    /** @deprecated legacy HTML body; read-only fallback. */
    content: { type: String },
    toc: {
      type: [
        {
          _id: false,
          id: String,
          text: String,
          level: Number,
        },
      ],
      default: [],
    },
    wordCount: { type: Number, default: 0 },
    readTime: { type: Number, default: 0 },

    excerpt: { type: String, default: "", trim: true, maxlength: 500 },
    coverImage: {
      type: {
        _id: false,
        url: { type: String, trim: true },
        alt: { type: String, trim: true, default: "" },
        caption: { type: String, trim: true },
      },
      default: null,
    },
    /** @deprecated use coverImage.url */
    featuredImage: { type: String, default: null },

    tags: [{ type: String, trim: true, lowercase: true }],
    category: { type: String, trim: true, lowercase: true, default: "" },
    featured: { type: Boolean, default: false },

    status: {
      type: String,
      enum: BLOG_STATUSES as unknown as string[],
      default: "draft",
    },
    publishedAt: { type: Date },
    scheduledFor: { type: Date },
    author: { type: String, required: true, default: "Yashdeep Tandon" },

    views: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },

    seo: {
      metaTitle: { type: String, trim: true, maxlength: 70 },
      metaDescription: { type: String, trim: true, maxlength: 200 },
      keywords: [{ type: String, trim: true, lowercase: true }],
      canonicalUrl: { type: String, trim: true },
      ogImage: { type: String, trim: true },
      noIndex: { type: Boolean, default: false },
    },

    /** Optimistic-concurrency counter; bumped on every save. */
    version: { type: Number, default: 0 },
    /** Set when subscribers were emailed about this post (prevents double-send). */
    notifiedAt: { type: Date },
    /** Scheduler should notify subscribers when it flips the post live. */
    pendingNotify: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    minimize: false,
  }
);

// ── Indexes ────────────────────────────────────────────────────────────────
BlogSchema.index({ status: 1, publishedAt: -1 });
BlogSchema.index({ status: 1, featured: 1, publishedAt: -1 });
BlogSchema.index({ status: 1, category: 1, publishedAt: -1 });
BlogSchema.index({ status: 1, tags: 1, publishedAt: -1 });
BlogSchema.index({ status: 1, scheduledFor: 1 });
BlogSchema.index({ updatedAt: -1 });
BlogSchema.index({ views: -1 });
BlogSchema.index(
  { title: "text", excerpt: "text", tags: "text", contentText: "text" },
  { weights: { title: 10, excerpt: 5, tags: 4, contentText: 1 }, name: "blog_text" }
);

// ── Hooks ──────────────────────────────────────────────────────────────────
BlogSchema.pre("save", async function () {
  const model = this.constructor as Model<IBlog>;

  // Slug: generate from title until the slug is locked (first publish or a
  // manual edit). Manual edits are applied by the API, which also sets
  // `slugLocked` and pushes the old slug to `previousSlugs`.
  const needsSlug =
    !this.slug ||
    (this.isModified("title") && !this.slugLocked && !this.isModified("slug"));
  if (needsSlug) {
    const base = slugify(this.title) || "post";
    const excludeId = this.isNew ? null : String(this._id);
    this.slug = await ensureUniqueSlug(model, base, excludeId);
  }

  if (this.isModified("status") && this.status === "published") {
    if (!this.publishedAt) this.publishedAt = new Date();
    this.slugLocked = true;
    this.scheduledFor = undefined;
  }

  if (!this.isNew) this.version = (this.version ?? 0) + 1;
});

const Blog: Model<IBlog> =
  (mongoose.models.Blog as Model<IBlog>) || mongoose.model<IBlog>("Blog", BlogSchema);

export default Blog;
