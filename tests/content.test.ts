import { describe, expect, it } from "vitest";
import type { JSONContent } from "@tiptap/core";
import {
  deriveContent,
  isEmptyDoc,
  emptyDoc,
  ContentError,
  estimateReadTime,
  sanitizeContentHtml,
} from "@/lib/blog/content";

const text = (t: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "text", text: t, ...(marks ? { marks } : {}) });
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });

describe("deriveContent", () => {
  it("renders headings with ids and builds a TOC", () => {
    const out = deriveContent(
      doc(
        { type: "heading", attrs: { level: 2 }, content: [text("Getting Started")] },
        p(text("hello world")),
        { type: "heading", attrs: { level: 3 }, content: [text("Install")] },
        { type: "heading", attrs: { level: 2 }, content: [text("Getting Started")] }
      )
    );
    expect(out.toc).toEqual([
      { id: "h-getting-started", text: "Getting Started", level: 2 },
      { id: "h-install", text: "Install", level: 3 },
      { id: "h-getting-started-2", text: "Getting Started", level: 2 },
    ]);
    expect(out.html).toContain('<h2 id="h-getting-started">Getting Started</h2>');
    expect(out.html).toContain('<h3 id="h-install">Install</h3>');
    expect(out.text).toBe("Getting Started hello world Install Getting Started");
    expect(out.wordCount).toBe(7);
  });

  it("highlights code blocks with lowlight and keeps the language", () => {
    const out = deriveContent(
      doc({
        type: "codeBlock",
        attrs: { language: "ts" },
        content: [text('const a: number = 1; // <script>alert(1)</script>')],
      })
    );
    expect(out.html).toContain('<pre class="hljs" data-language="ts">');
    expect(out.html).toContain('class="language-ts hljs"');
    expect(out.html).toMatch(/<span class="hljs-[\w-]+">/);
    // Script inside code is escaped, not executed
    expect(out.html).not.toContain("<script>");
    expect(out.html).toContain("&lt;script&gt;");
  });

  it("renders figures with caption and alignment", () => {
    const out = deriveContent(
      doc({
        type: "figure",
        attrs: { src: "https://x.public.blob.vercel-storage.com/a.png", alt: "Alt", caption: "Cap", align: "wide" },
      })
    );
    expect(out.html).toContain('<figure data-figure data-align="wide" class="blog-figure">');
    expect(out.html).toContain('alt="Alt"');
    expect(out.html).toContain("<figcaption>Cap</figcaption>");
    expect(out.imageCount).toBe(1);
    expect(out.readTime).toBe(1);
  });

  it("drops images that are not https", () => {
    const out = deriveContent(
      doc({ type: "figure", attrs: { src: "javascript:alert(1)", alt: "", caption: "", align: "center" } })
    );
    expect(out.html).not.toContain("<img");
    expect(out.html).not.toContain("javascript:");
  });

  it("strips javascript: links and marks external links", () => {
    const out = deriveContent(
      doc(
        p(text("evil", [{ type: "link", attrs: { href: "javascript:alert(1)" } }])),
        p(text("ext", [{ type: "link", attrs: { href: "https://example.com/x" } }])),
        p(text("int", [{ type: "link", attrs: { href: "https://example.test/blog/a" } }]))
      )
    );
    expect(out.html).not.toContain("javascript:");
    expect(out.html).toContain("<p><span>evil</span></p>");
    const ext = out.html.match(/<a [^>]*href="https:\/\/example.com\/x"[^>]*>/)?.[0] ?? "";
    expect(ext).toContain('rel="noopener noreferrer"');
    expect(ext).toContain('target="_blank"');
    const int = out.html.match(/<a [^>]*href="https:\/\/example.test\/blog\/a"[^>]*>/)?.[0] ?? "";
    expect(int).not.toContain("target=");
  });

  it("allows YouTube embeds only", () => {
    const out = deriveContent(
      doc({ type: "youtube", attrs: { src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } })
    );
    expect(out.html).toContain("<iframe");
    expect(out.html).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(out.html).toContain('loading="lazy"');

    const bad = sanitizeContentHtml('<iframe src="https://evil.example/embed"></iframe><p>ok</p>');
    expect(bad).not.toContain("<iframe");
    expect(bad).toContain("<p>ok</p>");
  });

  it("renders callouts, pull quotes and wrapped tables", () => {
    const out = deriveContent(
      doc(
        { type: "callout", attrs: { variant: "warning" }, content: [p(text("Careful"))] },
        { type: "pullQuote", content: [text("Big idea")] },
        {
          type: "table",
          content: [
            { type: "tableRow", content: [{ type: "tableHeader", content: [p(text("A"))] }] },
            { type: "tableRow", content: [{ type: "tableCell", content: [p(text("1"))] }] },
          ],
        }
      )
    );
    expect(out.html).toContain('<div data-callout="warning" class="callout"><p>Careful</p></div>');
    expect(out.html).toContain('<aside class="pullquote"><p>Big idea</p></aside>');
    expect(out.html).toContain('<div class="table-wrap"><table');
    expect(out.html).toContain("</table></div>");
  });

  it("removes script tags, event handlers and unknown tags from HTML", () => {
    const html = sanitizeContentHtml(
      '<p onclick="x()">hi<script>alert(1)</script><style>p{}</style><svg onload="x"></svg><img src="data:image/png;base64,AAA"></p>'
    );
    expect(html).toBe("<p>hi</p>");
  });

  it("rejects unknown node types", () => {
    expect(() => deriveContent(doc({ type: "marquee", content: [text("x")] }))).toThrow(ContentError);
  });

  it("rejects oversized documents", () => {
    const big = doc(p(text("x".repeat(2 * 1024 * 1024 + 10))));
    expect(() => deriveContent(big)).toThrow(/too large/);
  });

  it("treats empty docs as empty", () => {
    expect(isEmptyDoc(null)).toBe(true);
    expect(isEmptyDoc(emptyDoc())).toBe(true);
    expect(isEmptyDoc(doc(p(text("   "))))).toBe(true);
    expect(isEmptyDoc(doc(p(text("a"))))).toBe(false);
    expect(isEmptyDoc(doc({ type: "figure", attrs: { src: "https://a/b.png" } }))).toBe(false);
  });

  it("estimates reading time", () => {
    expect(estimateReadTime(0)).toBe(0);
    expect(estimateReadTime(100)).toBe(1);
    expect(estimateReadTime(1000)).toBe(5);
    expect(estimateReadTime(1000, 12)).toBe(7);
  });
});
