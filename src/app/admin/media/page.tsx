"use client";

import { useState, useEffect, useRef } from "react";
import { Copy, Eye, FileText, Folder, Image as ImageIcon, Loader2, Trash2, UploadCloud } from "lucide-react";
import { validateFiles, formatFileSize } from "@/lib/utils/fileValidation";
import { Button } from "@/components/ui/button";
import StatusMessage from "@/components/ui/StatusMessage";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface MediaFile {
  url: string;
  pathname: string;
  size: number;
  type?: string;
  name?: string;
  folder?: string;
  description?: string;
  uploadedAt?: string;
}

interface MediaResponse {
  files: {
    images: MediaFile[];
    documents: MediaFile[];
    others: MediaFile[];
  };
  allFiles: MediaFile[];
  pagination: {
    cursor: string | null;
    hasMore: boolean;
    limit: number;
  };
  stats: {
    total: number;
    images: number;
    documents: number;
    others: number;
  };
}

export default function MediaPage() {
  const [media, setMedia] = useState<MediaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<
    "all" | "images" | "documents" | "others"
  >("all");
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMedia = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/media");
      if (!response.ok) throw new Error("Failed to fetch media");

      const data = await response.json();
      setMedia(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedia();
  }, []);

  const handleFileUpload = async (files: FileList) => {
    if (!files.length) return;

    // Client-side validation using utility function
    const validation = validateFiles(files, {
      maxFiles: 10, // Allow up to 10 files at once
      allowMultiple: true,
    });

    if (validation.errors.length > 0) {
      setError(`Validation failed:\n${validation.errors.join("\n")}`);
      return;
    }

    if (validation.valid.length === 0) {
      setError("No valid files to upload");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const uploadPromises = validation.valid.map(async (file) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", "uploads");

        const response = await fetch("/api/media", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            `${file.name}: ${errorData.message || "Failed to upload"}`
          );
        }

        return response.json();
      });

      await Promise.all(uploadPromises);
      await fetchMedia();

      // Show success message with upload summary
      if (validation.valid.length > 1) {
        console.log(
          `Successfully uploaded ${
            validation.valid.length
          } files (${formatFileSize(validation.totalSize)} total)`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload files");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (url: string) => {
    if (!confirm("Are you sure you want to delete this file?")) return;

    try {
      const response = await fetch(
        `/api/media?url=${encodeURIComponent(url)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) throw new Error("Failed to delete file");

      await fetchMedia();
      setSelectedFiles(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete file");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedFiles.size === 0) return;
    if (
      !confirm(`Are you sure you want to delete ${selectedFiles.size} files?`)
    )
      return;

    try {
      await Promise.all(
        Array.from(selectedFiles).map(async (url) => {
          const response = await fetch(
            `/api/media?url=${encodeURIComponent(url)}`,
            {
              method: "DELETE",
            }
          );
          if (!response.ok) throw new Error(`Failed to delete ${url}`);
        })
      );

      await fetchMedia();
      setSelectedFiles(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete files");
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
  };

  const getFileIcon = (file: MediaFile) => {
    if (file.pathname.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
      return <ImageIcon className="size-6 text-foreground" aria-hidden />;
    }
    return <FileText className="size-6 text-muted-foreground" aria-hidden />;
  };

  const getDisplayFiles = () => {
    if (!media) return [];

    switch (selectedTab) {
      case "images":
        return media.files.images;
      case "documents":
        return media.files.documents;
      case "others":
        return media.files.others;
      default:
        return media.allFiles;
    }
  };

  const tabs = [
    { id: "all", name: "All Files", count: media?.stats.total || 0 },
    { id: "images", name: "Images", count: media?.stats.images || 0 },
    { id: "documents", name: "Documents", count: media?.stats.documents || 0 },
    { id: "others", name: "Others", count: media?.stats.others || 0 },
  ];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <StatusMessage kind="loading" title="Loading media" />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="flex flex-col gap-6 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="micro-cap text-muted-foreground">Admin / Assets</p>
          <h1 className="mt-3 display-lg text-foreground">Media Library</h1>
          <p className="mt-3 caption text-muted-foreground">
            Upload, organize, and manage your media files.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {selectedFiles.size > 0 && (
            <Button
              variant="destructive"
              size="cta"
              className="button-cap"
              onClick={handleBulkDelete}
            >
              <Trash2 aria-hidden />
              Delete Selected ({selectedFiles.size})
            </Button>
          )}
          <Button
            variant="solid"
            size="cta"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <UploadCloud aria-hidden />
            )}
            {uploading ? "Uploading..." : "Upload Files"}
          </Button>
        </div>
      </header>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.doc,.docx"
        onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
        className="hidden"
      />

      {/* Error Message */}
      {error && (
        <StatusMessage kind="error">
          <p className="whitespace-pre-line">{error}</p>
        </StatusMessage>
      )}

      {/* Upload Area */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload files"
        className="cursor-pointer border border-dashed border-border p-10 text-center transition-colors hover:border-foreground"
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          const files = e.dataTransfer.files;
          if (files) {
            const validation = validateFiles(files, {
              maxFiles: 10,
              allowMultiple: true,
            });
            if (validation.errors.length > 0) {
              setError(`Validation failed:\n${validation.errors.join("\n")}`);
              return;
            }
            handleFileUpload(files);
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragEnter={(e) => e.preventDefault()}
      >
        <UploadCloud className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <div className="mt-4 space-y-1">
          <p className="text-sm text-muted-foreground">
            <span className="button-cap text-foreground underline underline-offset-4">
              Click to upload
            </span>{" "}
            or drag and drop
          </p>
          <p className="micro-cap text-muted-foreground">
            PNG, JPG, GIF, PDF, DOC up to 10MB each
          </p>
          <p className="micro-cap text-ink-mute">
            Files are validated before upload to save time
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        value={selectedTab}
        onValueChange={(value) =>
          setSelectedTab(value as typeof selectedTab)
        }
      >
        <TabsList variant="line">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="micro-cap">
              {tab.name} ({tab.count})
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Files Grid */}
      {getDisplayFiles().length > 0 && (
        <div className="hairline-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {getDisplayFiles().map((file) => {
            const fileName = file.name || file.pathname.split("/").pop();
            const checked = selectedFiles.has(file.url);
            return (
              <article key={file.url} className="flex flex-col">
                {/* File Preview */}
                <div className="border-b border-border bg-surface">
                  {file.pathname.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={file.url}
                      alt={file.name || "Image"}
                      className="h-32 w-full object-cover grayscale"
                    />
                  ) : (
                    <div className="flex h-32 w-full items-center justify-center">
                      {getFileIcon(file)}
                    </div>
                  )}
                </div>

                {/* File Info */}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-semibold text-foreground">
                        {fileName}
                      </h3>
                      <p className="mt-1 micro-cap text-muted-foreground">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label={`Select ${fileName}`}
                      checked={checked}
                      onChange={(e) => {
                        const newSelected = new Set(selectedFiles);
                        if (e.target.checked) {
                          newSelected.add(file.url);
                        } else {
                          newSelected.delete(file.url);
                        }
                        setSelectedFiles(newSelected);
                      }}
                      className="size-4 shrink-0 accent-foreground"
                    />
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      variant="hairline"
                      className="min-h-9 flex-1 gap-1.5 micro-cap"
                      onClick={() => copyToClipboard(file.url)}
                    >
                      <Copy className="size-3.5" aria-hidden />
                      Copy URL
                    </Button>
                    <Button
                      variant="hairline"
                      size="icon"
                      className="size-9"
                      aria-label={`View ${fileName}`}
                      render={
                        <a href={file.url} target="_blank" rel="noopener noreferrer" />
                      }
                    >
                      <Eye className="size-3.5" aria-hidden />
                    </Button>
                    <Button
                      variant="destructive"
                      className="min-h-9 gap-1.5 micro-cap"
                      aria-label={`Delete ${fileName}`}
                      onClick={() => handleDelete(file.url)}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Delete
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {getDisplayFiles().length === 0 && (
        <div className="border border-dashed border-border py-12 text-center">
          <Folder className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <h3 className="mt-3 display-sm text-foreground">No files</h3>
          <p className="mt-1 caption text-muted-foreground">
            Get started by uploading your first file.
          </p>
        </div>
      )}
    </div>
  );
}
