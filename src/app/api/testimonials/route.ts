import { NextRequest } from "next/server";
import dbConnect from "@/lib/db/connection";
import Testimonial from "@/models/Testimonial";
import { withAdminAuth } from "@/middleware/adminAuth";
import {
  successResponse,
  withErrorHandling,
  createPaginationMeta,
  createdResponse,
  validationErrorResponse,
} from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { logDatabaseOperation, logAuthEvent } from "@/lib/utils/logger";
import { testimonialValidation } from "../../../lib/validation/testimonial";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/config";
import {
  PUBLIC_TESTIMONIAL_FIELDS,
  TESTIMONIAL_SORT_FIELDS,
  MAX_SEARCH_LENGTH,
  MAX_PAGE_SIZE,
  QUERY_TIME_LIMIT_MS,
  isAdminRequest,
  escapeRegex,
} from "@/lib/testimonials/publicView";

// GET /api/testimonials - Get testimonials with pagination and filtering
//
// Public callers only ever see approved testimonials, without contributor
// email or moderation fields. Admins get the full moderation view.
export const GET = withErrorHandling(async (request: NextRequest | Request) => {
  const startTime = Date.now();
  await dbConnect();

  const isAdmin = await isAdminRequest();
  const nextRequest = request as NextRequest;
  const { searchParams } = new URL(nextRequest.url);
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseInt(searchParams.get("limit") || "10", 10) || 10)
  );
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.slice(0, MAX_SEARCH_LENGTH);
  const sortByParam = searchParams.get("sortBy") || "createdAt";
  const sortBy = (TESTIMONIAL_SORT_FIELDS as readonly string[]).includes(sortByParam)
    ? sortByParam
    : "createdAt";
  const sortOrder = searchParams.get("sortOrder") || "desc";

  // Build filter object
  const filter: any = {};
  if (!isAdmin) {
    filter.status = "approved";
  } else if (status && ["pending", "approved", "rejected"].includes(status)) {
    filter.status = status;
  }
  if (search) {
    // Literal match only: user input must never be interpreted as a regex.
    const safe = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safe, $options: "i" } },
      { company: { $regex: safe, $options: "i" } },
      { content: { $regex: safe, $options: "i" } },
    ];
  }

  // Build sort object
  const sort: any = {};
  sort[sortBy] = sortOrder === "desc" ? -1 : 1;
  const projection = isAdmin ? undefined : PUBLIC_TESTIMONIAL_FIELDS;

  try {
    const skip = (page - 1) * limit;

    const [testimonials, total] = await Promise.all([
      Testimonial.find(filter, projection)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .maxTimeMS(QUERY_TIME_LIMIT_MS)
        .lean(),
      Testimonial.countDocuments(filter).maxTimeMS(QUERY_TIME_LIMIT_MS),
    ]);

    logDatabaseOperation(
      "fetch_testimonials",
      "testimonials",
      Date.now() - startTime,
      { page, limit, total, filter }
    );

    const pagination = createPaginationMeta(page, limit, total);

    return successResponse(
      "Testimonials retrieved successfully",
      testimonials,
      200,
      pagination
    );
  } catch (error) {
    throw error;
  }
});

// POST /api/testimonials - Create new testimonial
export const POST = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request) => {
    const startTime = Date.now();
    await dbConnect();

    const session = await getServerSession(authOptions);
    const body = await request.json();

    // Validate input
    const { error, value } = testimonialValidation.create.validate(body);
    if (error) {
      return validationErrorResponse(error.details[0].message);
    }

    try {
      const testimonial = new Testimonial(value);
      await testimonial.save();

      logDatabaseOperation(
        "create_testimonial",
        "testimonials",
        Date.now() - startTime,
        { testimonialId: testimonial._id }
      );

      logAuthEvent(
        "admin_access",
        session?.user?.id || "unknown",
        session?.user?.email,
        {
          action: "create_testimonial",
          resource: "testimonials",
          resourceId: testimonial._id.toString(),
          title: testimonial.name,
        }
      );

      return createdResponse(API_MESSAGES.TESTIMONIAL_CREATED, testimonial);
    } catch (error) {
      throw error;
    }
  })
);
