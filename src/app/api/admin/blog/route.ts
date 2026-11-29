import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { blogCreateSchema } from "@/lib/validation/schemas";
import {
  createdResponse,
  successResponse,
  validationErrorResponse,
  withErrorHandling,
  createPaginationMeta,
} from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { ADMIN_LIST_PROJECTION, toAdminPost, toAdminSummary, type BlogLike } from "@/lib/blog/mappers";
import { applySlugChange } from "@/lib/blog/publish";
import { workflowErrorResponse } from "@/lib/blog/admin-route";
import { BLOG_STATUSES, type BlogStatus } from "@/types/blog";
import { AUTHOR } from "@/lib/site";
import { logDatabaseOperation } from "@/lib/utils/logger";

const SORTS: Record<string, Record<string, 1 | -1>> = {
  updatedAt: { updatedAt: -1 },
  createdAt: { createdAt: -1 },
  publishedAt: { publishedAt: -1, updatedAt: -1 },
  title: { title: 1 },
  views: { views: -1 },
};

// GET /api/admin/blog — every post, any status, with filters.
export const GET = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request) => {
    await dbConnect();
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20));
    const q = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("status") ?? "";
    const category = searchParams.get("category")?.toLowerCase() ?? "";
    const tag = searchParams.get("tag")?.toLowerCase() ?? "";
    const featured = searchParams.get("featured");
    const sortKey = searchParams.get("sort") ?? "updatedAt";
    const order = searchParams.get("order");

    const filter: Record<string, unknown> = {};
    if (status && (BLOG_STATUSES as readonly string[]).includes(status)) filter.status = status as BlogStatus;
    if (category) filter.category = category;
    if (tag) filter.tags = tag;
    if (featured === "true") filter.featured = true;
    if (q) {
      // Prefix/substring on title is friendlier for admin search than $text.
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ title: { $regex: safe, $options: "i" } }, { slug: { $regex: safe, $options: "i" } }, { tags: { $regex: safe, $options: "i" } }];
    }

    let sort = SORTS[sortKey] ?? SORTS.updatedAt;
    if (order === "asc") sort = Object.fromEntries(Object.entries(sort).map(([k, v]) => [k, (v * -1) as 1 | -1]));

    const started = Date.now();
    const [total, docs] = await Promise.all([
      Blog.countDocuments(filter),
      Blog.find(filter).select(ADMIN_LIST_PROJECTION).sort(sort).skip((page - 1) * limit).limit(limit).lean<BlogLike[]>(),
    ]);
    logDatabaseOperation("admin_blog_list", "blogs", Date.now() - started, { total, page, limit });

    return successResponse("Posts retrieved", docs.map(toAdminSummary), 200, createPaginationMeta(page, limit, total));
  })
);

// POST /api/admin/blog — start a new draft.
export const POST = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request) => {
    await dbConnect();
    const body = await request.json().catch(() => ({}));
    const { error, value } = blogCreateSchema.validate(body, { stripUnknown: true });
    if (error) return validationErrorResponse(error.details[0]?.message ?? API_MESSAGES.VALIDATION_ERROR);

    const { slug, draftJson, ...rest } = value;
    const doc = new Blog({
      ...rest,
      author: rest.author ?? AUTHOR.name,
      draftJson: draftJson ?? null,
      status: "draft",
    });

    try {
      if (slug) {
        const ok = await applySlugChange(doc, slug);
        if (!ok) return validationErrorResponse("That slug is already taken");
      }
      await doc.save();
    } catch (err) {
      return workflowErrorResponse(err);
    }

    return createdResponse(API_MESSAGES.BLOG_CREATED, toAdminPost(doc));
  })
);
