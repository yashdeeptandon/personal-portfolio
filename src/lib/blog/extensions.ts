/**
 * TipTap schema shared by the admin editor (client) and the server-side HTML
 * generator. Keep this file free of React / DOM-only code: it runs in Node
 * inside `deriveContent()`.
 *
 * Client-only concerns (lowlight decorations, placeholders, node views,
 * slash menu) are layered on top in
 * `src/components/admin/blog/editor/extensions.client.ts`.
 */

import { Node, mergeAttributes, type AnyExtension, type Extensions } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Heading } from "@tiptap/extension-heading";
import { CodeBlock } from "@tiptap/extension-code-block";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Youtube } from "@tiptap/extension-youtube";

export const HEADING_LEVELS = [2, 3, 4] as const;

export const CALLOUT_VARIANTS = ["note", "tip", "warning", "important"] as const;
export type CalloutVariant = (typeof CALLOUT_VARIANTS)[number];

export const FIGURE_ALIGNMENTS = ["center", "wide", "left", "right"] as const;
export type FigureAlign = (typeof FIGURE_ALIGNMENTS)[number];

/** Heading with a stable `id` attribute so the TOC can deep-link. */
export const BlogHeading = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute("id"),
        renderHTML: (attributes) => (attributes.id ? { id: attributes.id } : {}),
      },
    };
  },
}).configure({ levels: [...HEADING_LEVELS] });

/**
 * Image with caption + alignment, rendered as `<figure>`. Replaces the stock
 * Image node so captions live in the document rather than as loose paragraphs.
 */
export const Figure = Node.create({
  name: "figure",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      caption: { default: "" },
      align: { default: "center" as FigureAlign },
      width: { default: null },
      height: { default: null },
      // Transient, editor-only. Never rendered; stripped before save.
      uploadId: { default: null, rendered: false },
      uploading: { default: false, rendered: false },
      progress: { default: null, rendered: false },
    };
  },

  addCommands() {
    return {
      setFigure:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },

  parseHTML() {
    return [
      {
        tag: "figure[data-figure]",
        getAttrs: (el) => {
          const node = el as HTMLElement;
          const img = node.querySelector("img");
          if (!img) return false;
          return {
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt") ?? "",
            caption: node.querySelector("figcaption")?.textContent ?? "",
            align: node.getAttribute("data-align") ?? "center",
            width: img.getAttribute("width"),
            height: img.getAttribute("height"),
          };
        },
      },
      {
        // Bare <img> pasted from elsewhere → figure without caption
        tag: "img[src]",
        getAttrs: (el) => {
          const img = el as HTMLImageElement;
          return {
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt") ?? "",
            caption: "",
            align: "center",
            width: img.getAttribute("width"),
            height: img.getAttribute("height"),
          };
        },
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { src, alt, caption, align, width, height } = node.attrs;
    const img: [string, Record<string, unknown>] = [
      "img",
      {
        src,
        alt: alt ?? "",
        loading: "lazy",
        decoding: "async",
        ...(width ? { width } : {}),
        ...(height ? { height } : {}),
      },
    ];
    const figure: unknown[] = [
      "figure",
      mergeAttributes(HTMLAttributes, {
        "data-figure": "",
        "data-align": align ?? "center",
        class: "blog-figure",
      }),
      img,
    ];
    if (caption) figure.push(["figcaption", {}, caption]);
    return figure as never;
  },
});

/** Callout block — note / tip / warning / important. */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      variant: {
        default: "note" as CalloutVariant,
        parseHTML: (el) => el.getAttribute("data-callout") ?? "note",
        renderHTML: (attrs) => ({ "data-callout": attrs.variant }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-callout]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { class: "callout" }), 0];
  },

  addCommands() {
    return {
      setCallout:
        (attrs) =>
        ({ commands }) =>
          commands.wrapIn(this.name, attrs),
      toggleCallout:
        (attrs) =>
        ({ commands }) =>
          commands.toggleWrap(this.name, attrs),
      unsetCallout:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
    };
  },
});

/** Pull quote — a large, display-type excerpt set apart from the flow. */
export const PullQuote = Node.create({
  name: "pullQuote",
  group: "block",
  content: "inline*",
  defining: true,

  parseHTML() {
    return [{ tag: "aside.pullquote" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { class: "pullquote" }), ["p", {}, 0]];
  },

  addCommands() {
    return {
      togglePullQuote:
        () =>
        ({ commands }) =>
          commands.toggleNode(this.name, "paragraph"),
    };
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    figure: {
      setFigure: (attrs: {
        src: string;
        alt?: string;
        caption?: string;
        align?: FigureAlign;
        width?: number | null;
        height?: number | null;
        uploadId?: string | null;
        uploading?: boolean;
        progress?: number | null;
      }) => ReturnType;
    };
    callout: {
      setCallout: (attrs?: { variant: CalloutVariant }) => ReturnType;
      toggleCallout: (attrs?: { variant: CalloutVariant }) => ReturnType;
      unsetCallout: () => ReturnType;
    };
    pullQuote: {
      togglePullQuote: () => ReturnType;
    };
  }
}

export const BlogYoutube = Youtube.configure({
  nocookie: true,
  modestBranding: true,
  allowFullscreen: true,
  controls: true,
  HTMLAttributes: { class: "blog-embed" },
});

/**
 * Extensions that define the document schema. Server and client must agree
 * on this list exactly, otherwise `generateHTML` will throw on unknown nodes.
 */
export interface BaseExtensionOverrides {
  /** Client swaps in a Figure with a React node view. */
  figure?: AnyExtension;
  /** Client swaps in a resizable Table. */
  table?: AnyExtension;
}

export function createBaseExtensions(overrides: BaseExtensionOverrides = {}): Extensions {
  return [
    StarterKit.configure({
      heading: false,
      codeBlock: false,
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        protocols: ["http", "https", "mailto"],
        HTMLAttributes: { rel: "noopener noreferrer" },
      },
      dropcursor: { color: "var(--foreground)", width: 2 },
    }),
    BlogHeading,
    overrides.figure ?? Figure,
    Callout,
    PullQuote,
    overrides.table ?? Table,
    TableRow,
    TableHeader,
    TableCell,
    BlogYoutube,
  ];
}

/** Server-side schema: base + plain code block (highlighting is applied to HTML). */
export function createServerExtensions(): Extensions {
  return [...createBaseExtensions(), CodeBlock.configure({ defaultLanguage: "plaintext" })];
}
