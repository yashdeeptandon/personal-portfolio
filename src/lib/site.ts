/**
 * Site-wide identity constants — single source for metadata, JSON-LD, RSS,
 * the article author block and share links.
 */

const rawUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXTAUTH_URL ||
  "https://thedecoder.in";

export const SITE_URL = rawUrl.replace(/\/+$/, "");

export const SITE_NAME = "Yashdeep Tandon";

export const AUTHOR = {
  name: "Yashdeep Tandon",
  initials: "YT",
  title: "Sr. Software Engineer",
  bio: "Full-stack engineer writing about building scalable web applications, developer tooling and the craft of shipping software.",
  twitter: "@YDT007",
  twitterUrl: "https://twitter.com/YDT007",
  github: "https://github.com/yashdeeptandon",
  linkedin: "https://linkedin.com/in/yashdeep-tandon",
  url: SITE_URL,
} as const;

export const BLOG = {
  title: "Journal",
  tagline: "Blog & Articles",
  description:
    "Essays, tutorials and field notes on web development, software architecture and engineering practice.",
  postsPerPage: 10,
  path: "/blog",
  feedPath: "/blog/feed.xml",
} as const;

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function postUrl(slug: string): string {
  return absoluteUrl(`${BLOG.path}/${slug}`);
}
