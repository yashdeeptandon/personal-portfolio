/**
 * Server-side content pipeline.
 *
 *   TipTap JSON ──▶ heading ids + TOC ──▶ generateHTML ──▶ code highlighting
 *              ──▶ table wrappers ──▶ sanitize-html (strict allowlist) ──▶ contentHtml
 *
 * Also extracts plain text (for the Mongo text index), word count and
 * reading time. Runs in Node only (no DOM): `@tiptap/html` uses zeed-dom,
 * `sanitize-html` uses htmlparser2, `lowlight` emits hast.
 */

import type { JSONContent } from "@tiptap/core";
import { generateHTML } from "@tiptap/html";
import sanitizeHtml from "sanitize-html";
import { createLowlight, common } from "lowlight";
import { toHtml } from "hast-util-to-html";
import { createServerExtensions } from "./extensions";
import { slugify } from "./slug";
import type { DerivedContent, TocItem } from "@/types/blog";
import { SITE_URL } from "@/lib/site";

export const MAX_CONTENT_JSON_BYTES = 2 * 1024 * 1024; // 2 MB
export const WORDS_PER_MINUTE = 200;
export const SECONDS_PER_IMAGE = 10;

const lowlight = createLowlight(common);

const ALLOWED_IFRAME_HOSTS = ["www.youtube.com", "www.youtube-nocookie.com"];

export class ContentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentError";
  }
}

export function isJsonDoc(value: unknown): value is JSONContent {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as JSONContent).type === "doc" &&
    (Array.isArray((value as JSONContent).content) || (value as JSONContent).content === undefined)
  );
}

export function emptyDoc(): JSONContent {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

/** True when the document has no meaningful content (no text, images, embeds). */
export function isEmptyDoc(doc: JSONContent | null | undefined): boolean {
  if (!doc || !isJsonDoc(doc)) return true;
  let hasContent = false;
  walk(doc, (node) => {
    if (hasContent) return;
    if (node.type === "text" && node.text && node.text.trim().length > 0) hasContent = true;
    if (node.type === "figure" || node.type === "youtube" || node.type === "codeBlock") hasContent = true;
  });
  return !hasContent;
}

function walk(node: JSONContent, visit: (n: JSONContent, parent: JSONContent | null) => void, parent: JSONContent | null = null) {
  visit(node, parent);
  node.content?.forEach((child) => walk(child, visit, node));
}

/** Concatenate the text of a node's inline children. */
export function nodeText(node: JSONContent): string {
  let out = "";
  walk(node, (n) => {
    if (n.type === "text" && n.text) out += n.text;
    if (n.type === "hardBreak") out += " ";
  });
  return out.replace(/\s+/g, " ").trim();
}

/**
 * Extract plain text from a document — block boundaries become spaces so
 * words never run together.
 */
export function extractText(doc: JSONContent): string {
  const parts: string[] = [];
  walk(doc, (n) => {
    if (n.type === "text" && n.text) parts.push(n.text);
    else if (n.type === "figure" && n.attrs?.caption) parts.push(String(n.attrs.caption));
  });
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function estimateReadTime(wordCount: number, imageCount = 0): number {
  if (wordCount === 0 && imageCount === 0) return 0;
  const seconds = (wordCount / WORDS_PER_MINUTE) * 60 + imageCount * SECONDS_PER_IMAGE;
  return Math.max(1, Math.round(seconds / 60));
}

/**
 * Assign deterministic ids to headings (mutates a deep copy) and return the
 * TOC. Ids are prefixed with `h-` so they can never collide with page chrome.
 */
export function assignHeadingIds(doc: JSONContent): { doc: JSONContent; toc: TocItem[] } {
  const copy: JSONContent = JSON.parse(JSON.stringify(doc));
  const used = new Map<string, number>();
  const toc: TocItem[] = [];

  walk(copy, (node) => {
    if (node.type !== "heading") return;
    const level = Number(node.attrs?.level ?? 2);
    const text = nodeText(node);
    const base = `h-${slugify(text) || "section"}`;
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const id = seen === 0 ? base : `${base}-${seen + 1}`;
    node.attrs = { ...(node.attrs ?? {}), id };
    if (level === 2 || level === 3 || level === 4) {
      toc.push({ id, text: text || "Untitled section", level });
    }
  });

  return { doc: copy, toc };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const CODE_BLOCK_RE =
  /<pre([^>]*)><code(?:\s+class="language-([^"]*)")?([^>]*)>([\s\S]*?)<\/code><\/pre>/g;

/** Highlight `<pre><code class="language-x">` blocks emitted by TipTap. */
export function highlightCodeBlocks(html: string): string {
  return html.replace(CODE_BLOCK_RE, (_m, _preAttrs, lang, _codeAttrs, body) => {
    const raw = decodeEntities(body);
    const language = (lang || "plaintext").toLowerCase();
    let inner: string;
    if (language !== "plaintext" && lowlight.registered(language)) {
      try {
        inner = toHtml(lowlight.highlight(language, raw));
      } catch {
        inner = escapeHtml(raw);
      }
    } else {
      inner = escapeHtml(raw);
    }
    return `<pre class="hljs" data-language="${escapeHtml(language)}"><code class="language-${escapeHtml(
      language
    )} hljs">${inner}</code></pre>`;
  });
}

/** Wrap tables so wide content scrolls instead of breaking the layout. */
export function wrapTables(html: string): string {
  return html.replace(/<table(\s[^>]*)?>/g, '<div class="table-wrap"><table$1>').replace(/<\/table>/g, "</table></div>");
}

function isExternalHref(href: string): boolean {
  try {
    const u = new URL(href, SITE_URL);
    return u.origin !== new URL(SITE_URL).origin;
  } catch {
    return true;
  }
}

export const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "a",
    "img", "figure", "figcaption", "table", "thead", "tbody", "tr", "th", "td",
    "colgroup", "col", "hr", "strong", "b", "em", "i", "u", "s", "br", "span",
    "div", "iframe", "aside", "sup", "sub",
  ],
  allowedAttributes: {
    a: ["href", "title", "rel", "target"],
    img: ["src", "alt", "title", "width", "height", "loading", "decoding"],
    code: ["class"],
    pre: ["class", "data-language"],
    span: ["class"],
    div: ["class", "data-callout", "data-youtube-video"],
    figure: ["class", "data-align", "data-figure"],
    iframe: ["src", "width", "height", "allow", "allowfullscreen", "title", "frameborder", "loading", "referrerpolicy"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
    col: ["style"],
    h2: ["id"],
    h3: ["id"],
    h4: ["id"],
    ol: ["start", "type"],
    aside: ["class"],
  },
  allowedClasses: {
    span: [/^hljs-[\w-]+$/],
    code: [/^language-[\w+#-]+$/, "hljs"],
    pre: ["hljs"],
    div: ["callout", "table-wrap", "blog-embed"],
    figure: ["blog-figure"],
    aside: ["pullquote"],
  },
  allowedStyles: {
    col: { width: [/^\d+(?:px|%)$/] },
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["https"], iframe: ["https"] },
  allowProtocolRelative: false,
  allowedIframeHostnames: ALLOWED_IFRAME_HOSTS,
  allowIframeRelativeUrls: false,
  disallowedTagsMode: "discard",
  transformTags: {
    a: (tagName, attribs) => {
      const href = (attribs.href ?? "").trim();
      // Unwrap links whose scheme we don't allow (javascript:, data:, …) so the
      // text survives but nothing clickable remains.
      if (!href || !/^(?:https?:|mailto:|\/|#)/i.test(href)) {
        return { tagName: "span", attribs: {} };
      }
      const out: Record<string, string> = { href };
      if (attribs.title) out.title = attribs.title;
      const rel = new Set((attribs.rel ?? "").split(/\s+/).filter(Boolean));
      if (isExternalHref(href)) {
        rel.add("noopener");
        rel.add("noreferrer");
        out.target = "_blank";
      }
      if (rel.size) out.rel = [...rel].join(" ");
      return { tagName, attribs: out };
    },
    iframe: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        loading: "lazy",
        referrerpolicy: "strict-origin-when-cross-origin",
        allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
      },
    }),
  },
  exclusiveFilter: (frame) =>
    // The sanitizer strips disallowed `src` values (bad schemes, non-YouTube
    // iframe hosts); drop the now-empty tag entirely rather than leave a husk.
    (frame.tag === "img" || frame.tag === "iframe") && !frame.attribs.src,
};

export function sanitizeContentHtml(html: string): string {
  return sanitizeHtml(html, SANITIZE_OPTIONS);
}

/** Validate that an image URL is acceptable for storage in a post. */
export function isAllowedImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return u.protocol === "https:" && u.hostname.length > 0;
  } catch {
    return false;
  }
}

/**
 * Derive every stored representation of a post body from its TipTap JSON.
 * Throws `ContentError` for malformed or oversized documents, and lets
 * `generateHTML` throw on unknown node types (which means the client sent a
 * schema we don't know — refuse rather than guess).
 */
export function deriveContent(input: JSONContent | null | undefined): DerivedContent {
  const doc = input && isJsonDoc(input) ? input : emptyDoc();
  const size = Buffer.byteLength(JSON.stringify(doc), "utf8");
  if (size > MAX_CONTENT_JSON_BYTES) {
    throw new ContentError(`Content is too large (${Math.round(size / 1024)} KB; max ${MAX_CONTENT_JSON_BYTES / 1024} KB)`);
  }

  const { doc: withIds, toc } = assignHeadingIds(doc);

  let imageCount = 0;
  walk(withIds, (n) => {
    if (n.type === "figure") imageCount += 1;
  });

  let html: string;
  try {
    html = generateHTML(withIds, createServerExtensions());
  } catch (error) {
    throw new ContentError(
      `Content could not be rendered: ${error instanceof Error ? error.message : "unknown node"}`
    );
  }
  html = highlightCodeBlocks(html);
  html = wrapTables(html);
  html = sanitizeContentHtml(html);

  const text = extractText(withIds);
  const wordCount = countWords(text);

  return {
    html,
    text,
    wordCount,
    readTime: estimateReadTime(wordCount, imageCount),
    toc,
    imageCount,
  };
}
