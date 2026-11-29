import { withAdminAuth } from "@/middleware/adminAuth";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { successResponse, withErrorHandling } from "@/lib/utils/response";
import { BLOG_CATEGORIES } from "@/lib/utils/constants";
import type { Taxonomy } from "@/types/blog";

// GET /api/admin/blog/taxonomy — categories (preset ∪ used) and tags with counts, any status.
export const GET = withAdminAuth(
  withErrorHandling(async () => {
    await dbConnect();
    const [categories, tags] = await Promise.all([
      Blog.aggregate<{ _id: string; count: number }>([
        { $match: { category: { $nin: ["", null] } } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
      Blog.aggregate<{ _id: string; count: number }>([
        { $unwind: "$tags" },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
    ]);

    const catMap = new Map<string, number>(BLOG_CATEGORIES.map((c) => [c, 0]));
    for (const c of categories) catMap.set(c._id, (catMap.get(c._id) ?? 0) + c.count);

    const taxonomy: Taxonomy = {
      categories: [...catMap.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      tags: tags.map((t) => ({ name: t._id, count: t.count })),
    };
    return successResponse("Taxonomy retrieved", taxonomy);
  })
);
