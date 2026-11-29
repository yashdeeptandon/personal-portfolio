import { OG_SIZE, renderOgImage } from "@/lib/blog/og";
import { getPostBySlug } from "@/lib/blog/queries";
import { labelize, readTimeLabel } from "@/lib/blog/format";
import { AUTHOR, BLOG, SITE_URL } from "@/lib/site";

export const runtime = "nodejs";
export const alt = `${BLOG.tagline} — ${AUTHOR.name}`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let title: string = BLOG.tagline;
  let subtitle: string | undefined = BLOG.description;
  let eyebrow: string = BLOG.title;

  try {
    const result = await getPostBySlug(slug);
    if (result.kind === "post") {
      title = result.post.title;
      subtitle = result.post.subtitle || result.post.excerpt || undefined;
      eyebrow = [BLOG.title, result.post.category ? labelize(result.post.category) : null, readTimeLabel(result.post.readTime)]
        .filter(Boolean)
        .join("  ·  ");
    }
  } catch {
    // fall back to generic card
  }

  return renderOgImage({
    eyebrow,
    title,
    subtitle,
    footerLeft: AUTHOR.name,
    footerRight: SITE_URL.replace(/^https?:\/\//, ""),
  });
}
