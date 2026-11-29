"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { isValidYoutubeUrl } from "@tiptap/extension-youtube";
import { createClientExtensions } from "./extensions.client";
import BubbleToolbar from "./BubbleToolbar";
import UrlDialog, { closedUrlDialog, isHttpUrl, type UrlDialogState } from "./UrlDialog";
import { insertImageFiles, pickAndInsertImages } from "./upload";

export interface EditorStats {
  words: number;
  characters: number;
}

export interface BlogEditorProps {
  initialContent: JSONContent | null;
  onChange: (json: JSONContent) => void;
  onStats?: (stats: EditorStats) => void;
  onRequestSave?: () => void;
  onRequestPublish?: () => void;
  placeholder?: string;
  autofocus?: boolean;
}

/** Remove figures whose upload hasn't finished — they'd point at blob: URLs. */
export function stripTransientNodes(doc: JSONContent): JSONContent {
  const clean = (node: JSONContent): JSONContent | null => {
    if (node.type === "figure" && node.attrs?.uploading) return null;
    if (node.type === "figure" && node.attrs) {
      const rest = { ...node.attrs };
      delete rest.uploadId;
      delete rest.uploading;
      delete rest.progress;
      return { ...node, attrs: rest };
    }
    if (!node.content) return node;
    return { ...node, content: node.content.map(clean).filter((n): n is JSONContent => n !== null) };
  };
  return clean(doc) ?? { type: "doc", content: [{ type: "paragraph" }] };
}

export default function BlogEditor({
  initialContent,
  onChange,
  onStats,
  onRequestSave,
  onRequestPublish,
  placeholder,
  autofocus = false,
}: BlogEditorProps) {
  const [dialog, setDialog] = useState<UrlDialogState>(closedUrlDialog);
  const callbacks = useRef({ onChange, onStats, onRequestSave, onRequestPublish });
  callbacks.current = { onChange, onStats, onRequestSave, onRequestPublish };

  const extensions = useMemo(
    () =>
      createClientExtensions({
        placeholder,
        onImage: (ed) => pickAndInsertImages(ed),
        onYoutube: (ed) =>
          setDialog({
            open: true,
            title: "Embed a YouTube video",
            label: "Video URL",
            placeholder: "https://www.youtube.com/watch?v=…",
            submitLabel: "Embed",
            validate: (v) => (isValidYoutubeUrl(v) ? null : "Enter a valid YouTube URL"),
            onSubmit: (src) => ed.chain().focus().setYoutubeVideo({ src }).run(),
          }),
      }),
    // placeholder is static for the editor's lifetime
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const editor = useEditor({
    extensions,
    content: initialContent ?? { type: "doc", content: [{ type: "paragraph" }] },
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    autofocus: autofocus ? "end" : false,
    editorProps: {
      attributes: {
        class: "prose-mono is-editor",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Article body",
        spellcheck: "true",
      },
      handlePaste: (view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length === 0) return false;
        event.preventDefault();
        const ed = editorRef.current;
        if (ed) void insertImageFiles(ed, files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length === 0) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        const ed = editorRef.current;
        if (ed) void insertImageFiles(ed, files, pos);
        return true;
      },
      handleKeyDown: (_view, event) => {
        const mod = event.metaKey || event.ctrlKey;
        if (mod && event.key.toLowerCase() === "s") {
          event.preventDefault();
          callbacks.current.onRequestSave?.();
          return true;
        }
        if (mod && event.key === "Enter") {
          event.preventDefault();
          callbacks.current.onRequestPublish?.();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      callbacks.current.onChange(stripTransientNodes(ed.getJSON()));
      callbacks.current.onStats?.({
        words: ed.storage.characterCount.words(),
        characters: ed.storage.characterCount.characters(),
      });
    },
    onCreate: ({ editor: ed }) => {
      callbacks.current.onStats?.({
        words: ed.storage.characterCount.words(),
        characters: ed.storage.characterCount.characters(),
      });
    },
  });

  const editorRef = useRef(editor);
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const openLinkDialog = useCallback(() => {
    if (!editor) return;
    const current = (editor.getAttributes("link").href as string | undefined) ?? "";
    setDialog({
      open: true,
      title: current ? "Edit link" : "Add link",
      label: "URL",
      initial: current,
      submitLabel: current ? "Update" : "Add",
      validate: isHttpUrl,
      onSubmit: (href) => editor.chain().focus().extendMarkRange("link").setLink({ href }).run(),
      onRemove: current ? () => editor.chain().focus().extendMarkRange("link").unsetLink().run() : undefined,
    });
  }, [editor]);

  // Mod+K → link
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openLinkDialog();
      }
    };
    dom.addEventListener("keydown", onKey);
    return () => dom.removeEventListener("keydown", onKey);
  }, [editor, openLinkDialog]);

  return (
    <div className="blog-editor">
      {editor && <BubbleToolbar editor={editor} onLink={openLinkDialog} />}
      <EditorContent editor={editor} />
      <UrlDialog state={dialog} onClose={() => setDialog((d) => ({ ...d, open: false }))} />
    </div>
  );
}
