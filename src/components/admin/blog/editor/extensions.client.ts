/**
 * Client-side editor schema: the shared base plus everything that only makes
 * sense in a browser (node views, live highlighting, placeholders, counters,
 * the slash menu).
 */

import type { Editor, Extensions } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import { Table } from "@tiptap/extension-table";
import { createLowlight, common } from "lowlight";
import { Figure, createBaseExtensions } from "@/lib/blog/extensions";
import FigureView from "./FigureView";
import CodeBlockView from "./CodeBlockView";
import { SlashCommand } from "./slash-command";
import { renderSlashMenu } from "./SlashMenu";

const lowlight = createLowlight(common);

const FigureWithView = Figure.extend({
  addNodeView() {
    return ReactNodeViewRenderer(FigureView, {
      stopEvent: ({ event }) => {
        const t = event.target as HTMLElement | null;
        return Boolean(t && (t.tagName === "INPUT" || t.tagName === "BUTTON" || t.closest("button")));
      },
    });
  },
});

const CodeBlockWithView = CodeBlockLowlight.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
}).configure({ lowlight, defaultLanguage: "plaintext", enableTabIndentation: true, tabSize: 2 });

export interface ClientExtensionOptions {
  placeholder?: string;
  onImage: (editor: Editor) => void;
  onYoutube: (editor: Editor) => void;
}

export function createClientExtensions(opts: ClientExtensionOptions): Extensions {
  return [
    ...createBaseExtensions({ figure: FigureWithView, table: Table.configure({ resizable: true, lastColumnResizable: false }) }),
    CodeBlockWithView,
    Placeholder.configure({
      includeChildren: true,
      placeholder: ({ node, editor }) => {
        if (node.type.name === "heading") return "Heading";
        if (node.type.name === "pullQuote") return "Pull quote";
        if (editor.isEmpty) return opts.placeholder ?? "Start writing, or type “/” for blocks…";
        return "";
      },
    }),
    CharacterCount,
    SlashCommand.configure({
      onImage: opts.onImage,
      onYoutube: opts.onYoutube,
      suggestion: { render: renderSlashMenu },
    }),
  ];
}
