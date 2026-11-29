import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { successResponse, withErrorHandling } from "@/lib/utils/response";
import { toAdminPost } from "@/lib/blog/mappers";
import { archivePost, unpublishPost } from "@/lib/blog/publish";
import { idFrom, isResponse, loadPost, type IdParams } from "@/lib/blog/admin-route";

// POST /api/admin/blog/[id]/unpublish — back to draft (or archive with {archive:true}).
export const POST = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;
    const body = (await request.json().catch(() => ({}))) as { archive?: boolean };
    if (body.archive) await archivePost(doc);
    else await unpublishPost(doc);
    return successResponse(body.archive ? "Post archived" : "Post unpublished", toAdminPost(doc));
  })
);
