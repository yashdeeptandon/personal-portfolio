/**
 * Small helpers shared by the admin blog API routes.
 */

import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { badRequestResponse, errorResponse, notFoundResponse, validationErrorResponse } from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { ContentError } from "./content";
import { PublishBlockedError, type BlogDoc } from "./publish";

export type IdParams = { params: Promise<{ id: string }> };

export async function idFrom(context?: IdParams): Promise<string> {
  const { id } = (await context?.params) ?? { id: "" };
  return id;
}

export function isObjectId(id: string): boolean {
  return /^[0-9a-f]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);
}

/** Load a post by id or return the error response to send. */
export async function loadPost(id: string): Promise<BlogDoc | NextResponse> {
  if (!isObjectId(id)) return badRequestResponse("Invalid post ID");
  await dbConnect();
  const doc = await Blog.findById(id);
  if (!doc) return notFoundResponse(API_MESSAGES.BLOG_NOT_FOUND);
  return doc;
}

export function isResponse(value: unknown): value is NextResponse {
  return value instanceof NextResponse;
}

/** Map workflow errors to API responses; rethrow anything unexpected. */
export function workflowErrorResponse(error: unknown): NextResponse {
  if (error instanceof PublishBlockedError) {
    return validationErrorResponse(error.message, { blockers: error.blockers });
  }
  if (error instanceof ContentError) {
    return validationErrorResponse(error.message);
  }
  if (error instanceof Error && error.message.includes("duplicate key")) {
    return errorResponse("A post with this slug already exists", 409);
  }
  throw error;
}
