import { NextRequest } from "next/server";
import { successResponse, withErrorHandling } from "@/lib/utils/response";
import { withRequestLogging } from "@/middleware/requestLogger";
import { getPublishedPosts, PUBLIC_LIST_MAX } from "@/lib/blog/queries";
import type { PublicSort } from "@/types/blog";

const SORTS: PublicSort[] = ["newest", "oldest", "popular"];

// GET /api/blog — published posts only. ?page&limit&q&category&tag&sort=newest|oldest|popular
export const GET = withRequestLogging(
  withErrorHandling(async (request: NextRequest | Request) => {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(PUBLIC_LIST_MAX, Math.max(1, parseInt(searchParams.get("limit") || "10", 10) || 10));
    const sortParam = searchParams.get("sort") as PublicSort | null;
    const sort = sortParam && SORTS.includes(sortParam) ? sortParam : "newest";

    const result = await getPublishedPosts({
      page,
      limit,
      q: searchParams.get("q")?.slice(0, 100) || undefined,
      category: searchParams.get("category") || undefined,
      tag: searchParams.get("tag") || undefined,
      sort,
    });

    return successResponse("Posts retrieved", result.posts, 200, result.pagination);
  })
);
