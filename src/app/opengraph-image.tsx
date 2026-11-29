import { OG_SIZE, renderOgImage } from "@/lib/blog/og";
import { AUTHOR, SITE_URL } from "@/lib/site";

export const runtime = "nodejs";
export const alt = `${AUTHOR.name} — ${AUTHOR.title}`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return renderOgImage({
    eyebrow: "Portfolio",
    title: `${AUTHOR.name} — ${AUTHOR.title}`,
    subtitle: "Full-stack engineering, developer tooling and the craft of shipping software.",
    footerLeft: AUTHOR.name,
    footerRight: SITE_URL.replace(/^https?:\/\//, ""),
  });
}
