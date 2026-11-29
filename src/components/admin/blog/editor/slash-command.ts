import { Extension, type Editor, type Range } from "@tiptap/core";
import Suggestion, { type SuggestionOptions, type SuggestionProps } from "@tiptap/suggestion";
import type { LucideIcon } from "lucide-react";
import {
  Code2,
  Heading2,
  Heading3,
  Heading4,
  Image as ImageIcon,
  Info,
  Lightbulb,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Table as TableIcon,
  TextQuote,
  TriangleAlert,
  Video as YoutubeIcon,
  Zap,
} from "lucide-react";
import type { CalloutVariant } from "@/lib/blog/extensions";

export interface SlashItem {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  icon: LucideIcon;
  group: "Text" | "Blocks" | "Media" | "Callouts";
  command: (ctx: { editor: Editor; range: Range }) => void;
}

export interface SlashCommandOptions {
  onImage: (editor: Editor) => void;
  onYoutube: (editor: Editor) => void;
  suggestion: Partial<SuggestionOptions<SlashItem>>;
}

const callout = (variant: CalloutVariant, title: string, description: string, icon: LucideIcon): SlashItem => ({
  id: `callout-${variant}`,
  title,
  description,
  keywords: ["callout", variant, "admonition", "aside"],
  icon,
  group: "Callouts",
  command: ({ editor, range }) => {
    editor.chain().focus().deleteRange(range).toggleCallout({ variant }).run();
  },
});

export function buildSlashItems(options: Pick<SlashCommandOptions, "onImage" | "onYoutube">): SlashItem[] {
  return [
    {
      id: "paragraph",
      title: "Text",
      description: "Plain paragraph",
      keywords: ["paragraph", "text", "p"],
      icon: Pilcrow,
      group: "Text",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setParagraph().run(),
    },
    {
      id: "h2",
      title: "Heading 2",
      description: "Section heading",
      keywords: ["heading", "h2", "title", "section"],
      icon: Heading2,
      group: "Text",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run(),
    },
    {
      id: "h3",
      title: "Heading 3",
      description: "Sub-section heading",
      keywords: ["heading", "h3", "subtitle"],
      icon: Heading3,
      group: "Text",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run(),
    },
    {
      id: "h4",
      title: "Heading 4",
      description: "Minor heading",
      keywords: ["heading", "h4"],
      icon: Heading4,
      group: "Text",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setHeading({ level: 4 }).run(),
    },
    {
      id: "bullet",
      title: "Bullet list",
      description: "Unordered list",
      keywords: ["list", "bullet", "ul", "unordered"],
      icon: List,
      group: "Text",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleBulletList().run(),
    },
    {
      id: "ordered",
      title: "Numbered list",
      description: "Ordered list",
      keywords: ["list", "numbered", "ol", "ordered"],
      icon: ListOrdered,
      group: "Text",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
    },
    {
      id: "quote",
      title: "Quote",
      description: "Block quotation",
      keywords: ["quote", "blockquote", "citation"],
      icon: Quote,
      group: "Blocks",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
    },
    {
      id: "pullquote",
      title: "Pull quote",
      description: "Large display excerpt",
      keywords: ["pull", "quote", "highlight", "display"],
      icon: TextQuote,
      group: "Blocks",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).togglePullQuote().run(),
    },
    {
      id: "code",
      title: "Code block",
      description: "Syntax-highlighted code",
      keywords: ["code", "pre", "snippet", "```"],
      icon: Code2,
      group: "Blocks",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setCodeBlock({ language: "typescript" }).run(),
    },
    {
      id: "table",
      title: "Table",
      description: "3 × 3 table with header row",
      keywords: ["table", "grid", "rows", "columns"],
      icon: TableIcon,
      group: "Blocks",
      command: ({ editor, range }) =>
        editor.chain().focus().deleteRange(range).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    },
    {
      id: "divider",
      title: "Divider",
      description: "Horizontal rule",
      keywords: ["divider", "hr", "rule", "separator", "---"],
      icon: Minus,
      group: "Blocks",
      command: ({ editor, range }) => editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
    },
    {
      id: "image",
      title: "Image",
      description: "Upload from your device",
      keywords: ["image", "photo", "picture", "figure", "upload"],
      icon: ImageIcon,
      group: "Media",
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).run();
        options.onImage(editor);
      },
    },
    {
      id: "youtube",
      title: "YouTube",
      description: "Embed a video",
      keywords: ["youtube", "video", "embed"],
      icon: YoutubeIcon,
      group: "Media",
      command: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).run();
        options.onYoutube(editor);
      },
    },
    callout("note", "Note", "Neutral aside", Info),
    callout("tip", "Tip", "Helpful pointer", Lightbulb),
    callout("warning", "Warning", "Something to watch out for", TriangleAlert),
    callout("important", "Important", "Must-read detail", Zap),
  ];
}

export function filterSlashItems(items: SlashItem[], query: string): SlashItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => item.title.toLowerCase().includes(q) || item.keywords.some((k) => k.includes(q)));
}

export type SlashSuggestionProps = SuggestionProps<SlashItem>;

export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: "slashCommand",

  addOptions() {
    return {
      onImage: () => {},
      onYoutube: () => {},
      suggestion: {
        char: "/",
        startOfLine: false,
        allowSpaces: false,
        command: ({ editor, range, props }) => {
          props.command({ editor, range });
        },
      },
    };
  },

  addProseMirrorPlugins() {
    const items = buildSlashItems(this.options);
    return [
      Suggestion<SlashItem>({
        editor: this.editor,
        ...this.options.suggestion,
        items: ({ query }) => filterSlashItems(items, query).slice(0, 12),
        allow: ({ state, range }) => {
          // Only inside paragraphs / headings, never in code blocks.
          const $from = state.doc.resolve(range.from);
          const type = $from.parent.type.name;
          return type === "paragraph" || type === "heading";
        },
      }),
    ];
  },
});
