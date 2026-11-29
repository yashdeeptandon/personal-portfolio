import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { successResponse, withErrorHandling } from "@/lib/utils/response";
import { toAdminPost } from "@/lib/blog/mappers";
import { savePost } from "@/lib/blog/publish";
import { idFrom, isResponse, loadPost, workflowErrorResponse, type IdParams } from "@/lib/blog/admin-route";

// POST /api/admin/blog/[id]/save — promote the autosaved draft into the live
// body without changing status ("Update" on a published post, "Save" on a draft).
export const POST = withAdminAuth(
  withErrorHandling(async (_request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;
    try {
      await savePost(doc);
    } catch (err) {
      return workflowErrorResponse(err);
    }
    return successResponse("Post saved", toAdminPost(doc));
  })
);
