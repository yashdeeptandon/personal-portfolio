"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Strikethrough,
  Underline,
  Columns3,
  Rows3,
  Trash2,
  type LucideIcon,
} from "lucide-react";

interface Props {
  editor: Editor;
  onLink: () => void;
}

function ToolButton({ icon: Icon, label, active, onClick, disabled }: { icon: LucideIcon; label: string; active?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex size-9 items-center justify-center transition-colors disabled:opacity-40 ${
        active ? "bg-foreground text-background" : "text-foreground hover:bg-surface"
      }`}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

const Divider = () => <span aria-hidden className="mx-0.5 h-5 w-px self-center bg-border" />;

/** Floating formatting toolbar on text selection; table controls inside tables. */
export default function BubbleToolbar({ editor, onLink }: Props) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      quote: e.isActive("blockquote"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      table: e.isActive("table"),
      codeBlock: e.isActive("codeBlock"),
    }),
  });

  return (
    <BubbleMenu
      editor={editor}
      updateDelay={120}
      options={{ placement: "top", offset: 10 }}
      shouldShow={({ editor: e, state, from, to }) => {
        if (e.isActive("figure") || e.isActive("youtube")) return false;
        if (e.isActive("table")) return true;
        if (e.isActive("codeBlock")) return false;
        return from !== to && state.doc.textBetween(from, to).trim().length > 0;
      }}
      className="z-50"
    >
      <div className="flex flex-col border border-border bg-popover text-popover-foreground">
        {!s.codeBlock && (
          <div className="flex items-stretch">
            <ToolButton icon={Bold} label="Bold" active={s.bold} onClick={() => editor.chain().focus().toggleBold().run()} />
            <ToolButton icon={Italic} label="Italic" active={s.italic} onClick={() => editor.chain().focus().toggleItalic().run()} />
            <ToolButton icon={Underline} label="Underline" active={s.underline} onClick={() => editor.chain().focus().toggleUnderline().run()} />
            <ToolButton icon={Strikethrough} label="Strikethrough" active={s.strike} onClick={() => editor.chain().focus().toggleStrike().run()} />
            <ToolButton icon={Code} label="Inline code" active={s.code} onClick={() => editor.chain().focus().toggleCode().run()} />
            <ToolButton icon={Link2} label={s.link ? "Edit link" : "Add link"} active={s.link} onClick={onLink} />
            {!s.table && (
              <>
                <Divider />
                <ToolButton icon={Heading2} label="Heading 2" active={s.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
                <ToolButton icon={Heading3} label="Heading 3" active={s.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
                <ToolButton icon={Quote} label="Quote" active={s.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
                <ToolButton icon={List} label="Bullet list" active={s.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()} />
                <ToolButton icon={ListOrdered} label="Numbered list" active={s.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
              </>
            )}
          </div>
        )}
        {s.table && (
          <div className="flex items-stretch border-t border-border">
            <span className="flex items-center px-3 micro-cap text-muted-foreground">Table</span>
            <Divider />
            <ToolButton icon={Columns3} label="Add column after" onClick={() => editor.chain().focus().addColumnAfter().run()} />
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().deleteColumn().run()} className="px-2 micro-cap text-muted-foreground hover:bg-surface hover:text-foreground">
              − col
            </button>
            <Divider />
            <ToolButton icon={Rows3} label="Add row after" onClick={() => editor.chain().focus().addRowAfter().run()} />
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().deleteRow().run()} className="px-2 micro-cap text-muted-foreground hover:bg-surface hover:text-foreground">
              − row
            </button>
            <Divider />
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleHeaderRow().run()} className="px-2 micro-cap text-muted-foreground hover:bg-surface hover:text-foreground">
              Header
            </button>
            <Divider />
            <ToolButton icon={Trash2} label="Delete table" onClick={() => editor.chain().focus().deleteTable().run()} />
          </div>
        )}
      </div>
    </BubbleMenu>
  );
}
