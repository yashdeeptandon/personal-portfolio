import type { JSONContent } from "@tiptap/core";

export const sampleDoc = (text = "Hello world. This is a test post body with enough words to count."): JSONContent => ({
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Intro" }] },
    { type: "paragraph", content: [{ type: "text", text }] },
    { type: "codeBlock", attrs: { language: "js" }, content: [{ type: "text", text: "const x = 1;" }] },
  ],
});

export const readyPostInput = (overrides: Record<string, unknown> = {}) => ({
  title: "A Ready Post",
  excerpt: "An excerpt that is definitely longer than twenty characters.",
  category: "react",
  tags: ["React", "Testing"],
  draftJson: sampleDoc(),
  ...overrides,
});
