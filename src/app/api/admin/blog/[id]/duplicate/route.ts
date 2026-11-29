import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { createdResponse, withErrorHandling } from "@/lib/utils/response";
import { toAdminPost } from "@/lib/blog/mappers";
import { duplicatePost } from "@/lib/blog/publish";
import { idFrom, isResponse, loadPost, type IdParams } from "@/lib/blog/admin-route";

// POST /api/admin/blog/[id]/duplicate — copy as a new draft.
export const POST = withAdminAuth(
  withErrorHandling(async (_request: NextRequest | Request, context?: IdParams) => {
    const doc = await loadPost(await idFrom(context));
    if (isResponse(doc)) return doc;
    const copy = await duplicatePost(doc);
    return createdResponse("Post duplicated", toAdminPost(copy));
  })
);
