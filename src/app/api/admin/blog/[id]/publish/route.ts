import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { blogPublishSchema } from "@/lib/validation/schemas";
import { successResponse, validationErrorResponse, withErrorHandling } from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { toAdminPost } from "@/lib/blog/mappers";
import { publishPost } from "@/lib/blog/publish";
import { idFrom, isResponse, loadPost, workflowErrorResponse, type IdParams } from "@/lib/blog/admin-route";
import { notifyInBackground } from "@/services/blog/notify";

// POST /api/admin/blog/[id]/publish — promote draft and go live now.
export const POST = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;

    const body = await request.json().catch(() => ({}));
    const { error, value } = blogPublishSchema.validate(body);
    if (error) return validationErrorResponse(error.details[0]?.message);

    try {
      await publishPost(doc, { notify: value.notifySubscribers });
    } catch (err) {
      return workflowErrorResponse(err);
    }

    if (doc.pendingNotify) notifyInBackground(doc);

    return successResponse(API_MESSAGES.BLOG_PUBLISHED, toAdminPost(doc));
  })
);
