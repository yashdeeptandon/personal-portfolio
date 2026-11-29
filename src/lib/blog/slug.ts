import baseSlugify from "slugify";

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MIN = 3;
export const SLUG_MAX = 120;

/** Turn a title (or a hand-typed slug) into a URL-safe slug. */
export function slugify(input: string): string {
  const s = baseSlugify(input ?? "", {
    lower: true,
    strict: true,
    trim: true,
    remove: /[*+~.()'"!:@]/g,
  }).slice(0, SLUG_MAX);
  return s.replace(/^-+|-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return (
    typeof slug === "string" &&
    slug.length >= SLUG_MIN &&
    slug.length <= SLUG_MAX &&
    SLUG_RE.test(slug)
  );
}

/** Anything with a Mongoose-style `exists()` — avoids coupling to the Blog model type. */
export interface SlugModel {
  exists(filter: Record<string, unknown>): PromiseLike<unknown>;
}

/**
 * Return `base` if no other post owns it (as current or previous slug),
 * otherwise `base-2`, `base-3`, … The model is passed in to avoid a circular
 * import between the Blog model and this helper.
 */
export async function ensureUniqueSlug(
  model: SlugModel,
  base: string,
  excludeId?: string | null
): Promise<string> {
  const root = isValidSlug(base) ? base : slugify(base) || "post";
  let candidate = root.length >= SLUG_MIN ? root : `${root}-post`;
  let n = 2;
  while (true) {
    const filter: Record<string, unknown> = {
      $or: [{ slug: candidate }, { previousSlugs: candidate }],
    };
    if (excludeId) filter._id = { $ne: excludeId };
    const exists = await model.exists(filter);
    if (!exists) return candidate;
    candidate = `${root}-${n++}`.slice(0, SLUG_MAX);
  }
}
