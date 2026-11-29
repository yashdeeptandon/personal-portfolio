import type { Editor } from "@tiptap/core";
import { toast } from "sonner";
import { uploadImage, validateImageFile } from "@/lib/blog/admin-api";

function findFigureByUploadId(editor: Editor, uploadId: string): { pos: number; attrs: Record<string, unknown> } | null {
  let found: { pos: number; attrs: Record<string, unknown> } | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === "figure" && node.attrs.uploadId === uploadId) {
      found = { pos, attrs: node.attrs };
      return false;
    }
    return true;
  });
  return found;
}

function updateFigure(editor: Editor, uploadId: string, patch: Record<string, unknown>): boolean {
  const hit = findFigureByUploadId(editor, uploadId);
  if (!hit) return false;
  const tr = editor.state.tr.setNodeMarkup(hit.pos, undefined, { ...hit.attrs, ...patch });
  tr.setMeta("addToHistory", false);
  editor.view.dispatch(tr);
  return true;
}

function removeFigure(editor: Editor, uploadId: string): void {
  const hit = findFigureByUploadId(editor, uploadId);
  if (!hit) return;
  const node = editor.state.doc.nodeAt(hit.pos);
  if (!node) return;
  const tr = editor.state.tr.delete(hit.pos, hit.pos + node.nodeSize);
  tr.setMeta("addToHistory", false);
  editor.view.dispatch(tr);
}

/**
 * Insert one figure per image file at `pos` (or the current selection) with a
 * local preview, upload in the background and swap in the final URL. Failed
 * uploads remove their placeholder and surface a toast.
 */
export async function insertImageFiles(editor: Editor, files: File[], pos?: number): Promise<void> {
  const images = files.filter((f) => f.type.startsWith("image/"));
  if (images.length === 0) return;

  for (const file of images) {
    const invalid = validateImageFile(file);
    if (invalid) {
      toast.error("Image skipped", { description: `${file.name}: ${invalid}` });
      continue;
    }
    const uploadId = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    const objectUrl = URL.createObjectURL(file);
    const attrs = {
      src: objectUrl,
      alt: "",
      caption: "",
      align: "center" as const,
      uploadId,
      uploading: true,
      progress: 0,
    };

    const chain = editor.chain().focus();
    if (typeof pos === "number") chain.insertContentAt(pos, { type: "figure", attrs });
    else chain.setFigure(attrs);
    chain.run();

    try {
      const result = await uploadImage(file, (fraction) => updateFigure(editor, uploadId, { progress: fraction }));
      updateFigure(editor, uploadId, { src: result.url, uploadId: null, uploading: false, progress: null });
    } catch (error) {
      removeFigure(editor, uploadId);
      toast.error("Upload failed", { description: error instanceof Error ? error.message : "Unknown error" });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/** Open a file picker and insert the chosen images. */
export function pickAndInsertImages(editor: Editor): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp,image/gif";
  input.multiple = true;
  input.onchange = () => {
    const files = Array.from(input.files ?? []);
    void insertImageFiles(editor, files);
  };
  input.click();
}
