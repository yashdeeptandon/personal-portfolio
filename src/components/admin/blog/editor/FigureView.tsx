"use client";

import { useEffect, useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { AlignCenter, AlignLeft, AlignRight, Maximize2, Trash2, Type } from "lucide-react";
import { FIGURE_ALIGNMENTS, type FigureAlign } from "@/lib/blog/extensions";

const ALIGN_ICON: Record<FigureAlign, typeof AlignCenter> = {
  center: AlignCenter,
  wide: Maximize2,
  left: AlignLeft,
  right: AlignRight,
};

/** Editor node view for images: inline caption, alignment, alt text, delete. */
export default function FigureView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const { src, alt, caption, align, uploading, progress } = node.attrs as {
    src: string;
    alt: string;
    caption: string;
    align: FigureAlign;
    uploading: boolean;
    progress: number | null;
  };
  const [editingAlt, setEditingAlt] = useState(false);
  const altRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingAlt) altRef.current?.focus();
  }, [editingAlt]);

  const btn =
    "flex size-8 items-center justify-center border border-border bg-background text-foreground transition-colors hover:border-foreground disabled:opacity-40";

  return (
    <NodeViewWrapper
      as="figure"
      data-figure=""
      data-align={align}
      className={`blog-figure group relative my-9 ${selected ? "ring-1 ring-foreground ring-offset-4 ring-offset-background" : ""}`}
      data-drag-handle
    >
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className={`block w-full border border-border ${uploading ? "opacity-60" : ""}`} draggable={false} />

        {uploading && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-background/80 p-3" aria-live="polite">
            <span className="micro-cap text-muted-foreground">Uploading {Math.round((progress ?? 0) * 100)}%</span>
            <div className="h-px w-full bg-border">
              <div className="h-px bg-foreground transition-[width] duration-200" style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} />
            </div>
          </div>
        )}

        {!uploading && (
          <div
            className={`absolute top-2 right-2 flex gap-1 transition-opacity ${selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"}`}
            contentEditable={false}
          >
            {FIGURE_ALIGNMENTS.map((a) => {
              const Icon = ALIGN_ICON[a];
              return (
                <button
                  key={a}
                  type="button"
                  title={`Align ${a}`}
                  aria-label={`Align ${a}`}
                  aria-pressed={align === a}
                  onClick={() => updateAttributes({ align: a })}
                  className={`${btn} ${align === a ? "bg-foreground text-background" : ""}`}
                >
                  <Icon className="size-3.5" aria-hidden />
                </button>
              );
            })}
            <button type="button" title="Alt text" aria-label="Edit alt text" onClick={() => setEditingAlt((v) => !v)} className={`${btn} ${alt ? "" : "border-dashed"}`}>
              <Type className="size-3.5" aria-hidden />
            </button>
            <button type="button" title="Remove image" aria-label="Remove image" onClick={() => deleteNode()} className={btn}>
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {editingAlt && (
        <div className="mt-2 flex items-center gap-2" contentEditable={false}>
          <label htmlFor={`alt-${node.attrs.uploadId ?? src}`} className="micro-cap text-muted-foreground">
            Alt
          </label>
          <input
            ref={altRef}
            id={`alt-${node.attrs.uploadId ?? src}`}
            value={alt}
            onChange={(e) => updateAttributes({ alt: e.target.value })}
            onBlur={() => setEditingAlt(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault();
                setEditingAlt(false);
              }
            }}
            placeholder="Describe the image for screen readers"
            className="h-9 flex-1 border border-border bg-transparent px-3 text-sm text-foreground placeholder:text-ink-mute focus:border-foreground focus:outline-none"
          />
        </div>
      )}

      <figcaption className="mt-3" contentEditable={false}>
        <input
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          placeholder="Add a caption (optional)"
          aria-label="Image caption"
          className="w-full bg-transparent micro-cap text-muted-foreground placeholder:text-ink-mute focus:text-foreground focus:outline-none"
        />
      </figcaption>
      {!alt && !uploading && (
        <p className="mt-1 micro-cap text-ink-mute" contentEditable={false}>
          No alt text yet
        </p>
      )}
    </NodeViewWrapper>
  );
}
