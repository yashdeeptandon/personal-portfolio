import { NextRequest, NextResponse } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { blogPatchSchema } from "@/lib/validation/schemas";
import { successResponse, validationErrorResponse, withErrorHandling } from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { toAdminPost } from "@/lib/blog/mappers";
import { applySlugChange, revalidateBlog } from "@/lib/blog/publish";
import { idFrom, isResponse, loadPost, workflowErrorResponse, type IdParams } from "@/lib/blog/admin-route";
import { logDatabaseOperation } from "@/lib/utils/logger";

// GET /api/admin/blog/[id] — full document for the editor.
export const GET = withAdminAuth(
  withErrorHandling(async (_request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;
    return successResponse("Post retrieved", toAdminPost(doc));
  })
);

// PATCH /api/admin/blog/[id] — autosave + metadata edits (never changes status).
export const PATCH = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;

    const body = await request.json().catch(() => ({}));
    const { error, value } = blogPatchSchema.validate(body, { stripUnknown: true });
    if (error) return validationErrorResponse(error.details[0]?.message ?? API_MESSAGES.VALIDATION_ERROR);

    const { version, slug, draftJson, coverImage, seo, ...fields } = value;

    if (typeof version === "number" && version !== doc.version) {
      return NextResponse.json(
        {
          success: false,
          message: "This post was changed elsewhere. Reload to continue.",
          error: "version_conflict",
          data: { serverVersion: doc.version, updatedAt: doc.updatedAt },
        },
        { status: 409 }
      );
    }

    if (typeof slug === "string" && slug !== doc.slug) {
      const ok = await applySlugChange(doc, slug);
      if (!ok) return validationErrorResponse("That slug is already taken", { field: "slug" });
    }

    Object.assign(doc, fields);
    if (draftJson !== undefined) {
      doc.draftJson = draftJson;
      doc.markModified("draftJson");
    }
    if (coverImage !== undefined) {
      doc.coverImage = coverImage && coverImage.url ? { url: coverImage.url, alt: coverImage.alt ?? "", caption: coverImage.caption } : null;
      doc.markModified("coverImage");
    }
    if (seo) {
      doc.seo = { ...(doc.seo ?? {}), ...seo };
      doc.markModified("seo");
    }

    try {
      await doc.save();
    } catch (err) {
      return workflowErrorResponse(err);
    }

    // Metadata on a live post (title, tags, cover, …) is visible immediately.
    if (doc.status === "published") revalidateBlog([doc.slug, ...doc.previousSlugs]);

    return successResponse(API_MESSAGES.BLOG_UPDATED, toAdminPost(doc));
  })
);

// DELETE /api/admin/blog/[id]
export const DELETE = withAdminAuth(
  withErrorHandling(async (_request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;
    const slugs = [doc.slug, ...doc.previousSlugs];
    const wasLive = doc.status === "published";
    await doc.deleteOne();
    logDatabaseOperation("delete", "blogs", undefined, { id: String(doc._id), slug: doc.slug });
    if (wasLive) revalidateBlog(slugs);
    return successResponse(API_MESSAGES.BLOG_DELETED, { id: String(doc._id) });
  })
);
