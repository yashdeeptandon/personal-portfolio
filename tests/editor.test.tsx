// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { createClientExtensions } from "@/components/admin/blog/editor/extensions.client";
import { deriveContent } from "@/lib/blog/content";
import BlogEditor, { stripTransientNodes } from "@/components/admin/blog/editor/BlogEditor";
import { sampleDoc } from "./fixtures";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() } }));

afterEach(cleanup);

function headless(content?: object) {
  return new Editor({
    extensions: createClientExtensions({ onImage: () => {}, onYoutube: () => {} }),
    content,
  });
}

describe("editor schema ↔ server pipeline parity", () => {
  it("every block the editor can insert renders through deriveContent", () => {
    const editor = headless();
    editor
      .chain()
      .setHeading({ level: 2 })
      .insertContent("Section")
      .enter()
      .insertContent("Body text with ")
      .toggleBold()
      .insertContent("bold")
      .toggleBold()
      .enter()
      .setCodeBlock({ language: "typescript" })
      .insertContent("const x = 1;")
      .run();
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph" });
    editor.commands.focus("end");
    editor.chain().toggleCallout({ variant: "warning" }).insertContent("Careful").run();
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "pullQuote", content: [{ type: "text", text: "Big idea" }] });
    editor.commands.insertContentAt(editor.state.doc.content.size, {
      type: "figure",
      attrs: { src: "https://x.public.blob.vercel-storage.com/a.png", alt: "A", caption: "Cap", align: "wide" },
    });
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph" });
    editor.commands.focus("end");
    editor.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true });
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph" });
    editor.commands.focus("end");
    editor.commands.setYoutubeVideo({ src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
    editor.commands.insertContentAt(editor.state.doc.content.size, { type: "paragraph" });
    editor.commands.focus("end");
    editor.commands.setHorizontalRule();

    const json = stripTransientNodes(editor.getJSON());
    const types = new Set<string>();
    const walk = (n: { type?: string; content?: unknown[] }) => {
      if (n.type) types.add(n.type);
      (n.content as { type?: string; content?: unknown[] }[] | undefined)?.forEach(walk);
    };
    walk(json);
    expect([...types]).toEqual(
      expect.arrayContaining(["heading", "paragraph", "codeBlock", "callout", "pullQuote", "figure", "table", "tableRow", "tableHeader", "tableCell", "youtube", "horizontalRule"])
    );

    const out = deriveContent(json);
    expect(out.html).toContain('<h2 id="h-section">Section</h2>');
    expect(out.html).toContain("<strong>bold</strong>");
    expect(out.html).toContain('data-language="typescript"');
    expect(out.html).toContain('data-callout="warning"');
    expect(out.html).toContain('<aside class="pullquote">');
    expect(out.html).toContain('<figure data-figure data-align="wide" class="blog-figure">');
    expect(out.html).toContain('<div class="table-wrap"><table');
    expect(out.html).toContain("youtube-nocookie.com/embed/");
    expect(out.html).toContain("<hr");
    expect(out.toc).toEqual([{ id: "h-section", text: "Section", level: 2 }]);
    editor.destroy();
  });

  it("round-trips a stored document without loss", () => {
    const editor = headless(sampleDoc());
    // Headings gain an `id: null` attr (assigned at publish); everything else is identical.
    const strip = (n: Record<string, unknown>): unknown => {
      const out: Record<string, unknown> = { ...n };
      if (out.attrs && typeof out.attrs === "object") {
        const attrs = Object.fromEntries(Object.entries(out.attrs as Record<string, unknown>).filter(([, v]) => v !== null));
        if (Object.keys(attrs).length) out.attrs = attrs;
        else delete out.attrs;
      }
      if (Array.isArray(out.content)) out.content = (out.content as Record<string, unknown>[]).map(strip);
      return out;
    };
    expect(strip(editor.getJSON() as Record<string, unknown>)).toEqual(sampleDoc());
    expect(deriveContent(editor.getJSON()).text).toBe(deriveContent(sampleDoc()).text);
    editor.destroy();
  });

  it("strips uploading figures and transient attrs before save", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "figure", attrs: { src: "blob:x", alt: "", caption: "", align: "center", uploadId: "u1", uploading: true, progress: 0.4 } },
        { type: "figure", attrs: { src: "https://a/b.png", alt: "", caption: "", align: "center", uploadId: null, uploading: false, progress: null } },
      ],
    };
    const out = stripTransientNodes(doc);
    expect(out.content).toHaveLength(1);
    expect(out.content?.[0].attrs).toEqual({ src: "https://a/b.png", alt: "", caption: "", align: "center" });
  });

  it("restricts headings to levels 2–4", () => {
    const editor = headless();
    editor.commands.setHeading({ level: 1 as 2 });
    expect(editor.isActive("heading", { level: 1 })).toBe(false);
    editor.commands.setHeading({ level: 4 });
    expect(editor.isActive("heading", { level: 4 })).toBe(true);
    editor.destroy();
  });
});

describe("<BlogEditor />", () => {
  it("mounts, renders content and reports changes + stats", async () => {
    const onChange = vi.fn();
    const onStats = vi.fn();
    render(<BlogEditor initialContent={sampleDoc("alpha beta gamma")} onChange={onChange} onStats={onStats} />);
    const box = await screen.findByRole("textbox", { name: "Article body" });
    await waitFor(() => expect(box.querySelector("h2")?.textContent).toBe("Intro"));
    expect(box.querySelector("pre code")?.textContent).toContain("const x = 1;");
    expect(box.querySelector("select[aria-label='Code language']")).not.toBeNull();
    await waitFor(() => expect(onStats).toHaveBeenCalled());
    expect(onStats.mock.calls.at(-1)?.[0].words).toBeGreaterThan(3);
  });
});
