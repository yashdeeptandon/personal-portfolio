/**
 * Client-side wrapper around the admin blog API. Every call resolves to the
 * `data` payload or throws `ApiError` with the server's message/status.
 */

import type { AdminPost, AdminPostSummary, BlogStats, PaginationMeta, Taxonomy } from "@/types/blog";
import type { JSONContent } from "@tiptap/core";

export class ApiError extends Error {
  status: number;
  data: unknown;
  code?: string;
  constructor(message: string, status: number, data?: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.code = code;
  }
}

interface Envelope<T> {
  success: boolean;
  message: string;
  data?: T;
  pagination?: PaginationMeta;
  error?: unknown;
}

async function request<T>(url: string, init: RequestInit = {}): Promise<{ data: T; pagination?: PaginationMeta }> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...(init.headers ?? {}) },
    cache: "no-store",
  });
  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    body = null;
  }
  if (!res.ok || !body?.success) {
    const message = body?.message || `Request failed (${res.status})`;
    const code = typeof body?.error === "string" ? body.error : undefined;
    throw new ApiError(message, res.status, body?.error ?? body?.data, code);
  }
  return { data: body.data as T, pagination: body.pagination };
}

export interface ListParams {
  page?: number;
  limit?: number;
  q?: string;
  status?: string;
  category?: string;
  tag?: string;
  featured?: boolean;
  sort?: string;
  order?: "asc" | "desc";
}

export interface PostPatch {
  title?: string;
  subtitle?: string;
  excerpt?: string;
  slug?: string;
  draftJson?: JSONContent | null;
  coverImage?: { url: string; alt: string; caption?: string } | null;
  category?: string;
  tags?: string[];
  featured?: boolean;
  seo?: AdminPost["seo"];
  version?: number;
}

const base = "/api/admin/blog";

export const adminBlogApi = {
  list(params: ListParams) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === "" || v === null || v === false) continue;
      sp.set(k, String(v));
    }
    return request<AdminPostSummary[]>(`${base}?${sp}`);
  },
  create(input: { title: string } & Partial<PostPatch>) {
    return request<AdminPost>(base, { method: "POST", body: JSON.stringify(input) }).then((r) => r.data);
  },
  get(id: string) {
    return request<AdminPost>(`${base}/${id}`).then((r) => r.data);
  },
  patch(id: string, patch: PostPatch, init: RequestInit = {}) {
    return request<AdminPost>(`${base}/${id}`, { method: "PATCH", body: JSON.stringify(patch), ...init }).then((r) => r.data);
  },
  publish(id: string, body: { notifySubscribers?: boolean } = {}) {
    return request<AdminPost>(`${base}/${id}/publish`, { method: "POST", body: JSON.stringify(body) }).then((r) => r.data);
  },
  unpublish(id: string, archive = false) {
    return request<AdminPost>(`${base}/${id}/unpublish`, { method: "POST", body: JSON.stringify({ archive }) }).then((r) => r.data);
  },
  schedule(id: string, body: { scheduledFor: string; notifySubscribers?: boolean }) {
    return request<AdminPost>(`${base}/${id}/schedule`, { method: "POST", body: JSON.stringify(body) }).then((r) => r.data);
  },
  save(id: string) {
    return request<AdminPost>(`${base}/${id}/save`, { method: "POST" }).then((r) => r.data);
  },
  duplicate(id: string) {
    return request<AdminPost>(`${base}/${id}/duplicate`, { method: "POST" }).then((r) => r.data);
  },
  remove(id: string) {
    return request<{ id: string }>(`${base}/${id}`, { method: "DELETE" }).then((r) => r.data);
  },
  slugCheck(slug: string, excludeId?: string) {
    const sp = new URLSearchParams({ slug });
    if (excludeId) sp.set("excludeId", excludeId);
    return request<{ slug: string; valid: boolean; available: boolean; suggestion: string | null }>(`${base}/slug-check?${sp}`).then((r) => r.data);
  },
  stats() {
    return request<BlogStats>(`${base}/stats`).then((r) => r.data);
  },
  taxonomy() {
    return request<Taxonomy>(`${base}/taxonomy`).then((r) => r.data);
  },
};

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export function validateImageFile(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Only JPEG, PNG, WebP and GIF images are allowed";
  if (file.size > IMAGE_MAX_BYTES) return `Image is too large (${(file.size / 1024 / 1024).toFixed(1)} MB, max 5 MB)`;
  return null;
}

/** Upload through the existing media endpoint, reporting progress 0–1. */
export function uploadImage(
  file: File,
  onProgress?: (fraction: number) => void,
  folder = "blog"
): Promise<{ url: string; name: string; size: number }> {
  const invalid = validateImageFile(file);
  if (invalid) return Promise.reject(new ApiError(invalid, 400));

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);
    form.append("folder", folder);
    xhr.open("POST", "/api/media");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onerror = () => reject(new ApiError("Upload failed — check your connection", 0));
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && body?.data?.file?.url) {
          resolve({ url: body.data.file.url, name: file.name, size: file.size });
        } else {
          reject(new ApiError(body?.message || "Upload failed", xhr.status));
        }
      } catch {
        reject(new ApiError("Upload failed", xhr.status));
      }
    };
    xhr.send(form);
  });
}
