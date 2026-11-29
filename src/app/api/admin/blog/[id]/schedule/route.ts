import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { blogScheduleSchema } from "@/lib/validation/schemas";
import { successResponse, validationErrorResponse, withErrorHandling } from "@/lib/utils/response";
import { toAdminPost } from "@/lib/blog/mappers";
import { schedulePost } from "@/lib/blog/publish";
import { idFrom, isResponse, loadPost, workflowErrorResponse, type IdParams } from "@/lib/blog/admin-route";

// POST /api/admin/blog/[id]/schedule — { scheduledFor: ISO, notifySubscribers? }
export const POST = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;

    const body = await request.json().catch(() => ({}));
    const { error, value } = blogScheduleSchema.validate(body);
    if (error) return validationErrorResponse(error.details[0]?.message);

    try {
      await schedulePost(doc, { scheduledFor: new Date(value.scheduledFor), notify: value.notifySubscribers });
    } catch (err) {
      return workflowErrorResponse(err);
    }
    return successResponse("Post scheduled", toAdminPost(doc));
  })
);
