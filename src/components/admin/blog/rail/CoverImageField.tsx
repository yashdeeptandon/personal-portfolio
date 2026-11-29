"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { uploadImage } from "@/lib/blog/admin-api";
import type { CoverImage } from "@/types/blog";
import { Field, inputCls } from "./RailSection";

export default function CoverImageField({ value, onChange }: { value: CoverImage | null; onChange: (v: CoverImage | null) => void }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setProgress(0);
    try {
      const res = await uploadImage(file, setProgress, "blog/covers");
      onChange({ url: res.url, alt: value?.alt ?? "", caption: value?.caption });
    } catch (e) {
      toast.error("Cover upload failed", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      {value?.url ? (
        <div className="group relative aspect-[16/9] overflow-hidden border border-border">
          <Image src={value.url} alt={value.alt || ""} fill sizes="320px" className="object-cover grayscale transition-[filter] group-hover:grayscale-0" />
          <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-background/80 p-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button type="button" onClick={() => fileInput.current?.click()} className="border border-border bg-background px-2 py-1 micro-cap text-foreground hover:border-foreground">
              Replace
            </button>
            <button type="button" onClick={() => onChange(null)} aria-label="Remove cover image" className="flex size-7 items-center justify-center border border-border bg-background text-foreground hover:border-foreground">
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void upload(f);
          }}
          disabled={progress !== null}
          className={`flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 border border-dashed p-4 text-center transition-colors ${
            dragging ? "border-foreground bg-surface" : "border-border hover:border-foreground"
          }`}
        >
          <ImagePlus className="size-5 text-muted-foreground" aria-hidden />
          <span className="micro-cap text-muted-foreground">{progress !== null ? `Uploading ${Math.round(progress * 100)}%` : "Drop or choose a cover"}</span>
          <span className="caption text-ink-mute">JPEG, PNG, WebP or GIF · up to 5 MB · 16:9 works best</span>
        </button>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = "";
        }}
      />
      {progress !== null && value?.url && (
        <div className="h-px w-full bg-border">
          <div className="h-px bg-foreground transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      {value?.url && (
        <>
          <Field label="Alt text" htmlFor="cover-alt" hint={value.alt ? undefined : "Required before publishing — describe the image for screen readers."} counter={`${value.alt?.length ?? 0}/200`}>
            <input id="cover-alt" value={value.alt ?? ""} maxLength={200} onChange={(e) => onChange({ ...value, alt: e.target.value })} className={inputCls} placeholder="What does the image show?" />
          </Field>
          <Field label="Caption" htmlFor="cover-caption" counter={`${value.caption?.length ?? 0}/300`}>
            <input id="cover-caption" value={value.caption ?? ""} maxLength={300} onChange={(e) => onChange({ ...value, caption: e.target.value })} className={inputCls} placeholder="Optional credit or context" />
          </Field>
        </>
      )}
    </div>
  );
}
