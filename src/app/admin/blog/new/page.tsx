"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import StatusMessage from "@/components/ui/StatusMessage";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BlogFormData {
  title: string;
  content: string;
  excerpt: string;
  featuredImage: string;
  tags: string[];
  category: string;
  status: "draft" | "published" | "archived";
  seo: {
    metaTitle: string;
    metaDescription: string;
    keywords: string[];
  };
}

export default function NewBlogPost() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState<BlogFormData>({
    title: "",
    content: "",
    excerpt: "",
    featuredImage: "",
    tags: [],
    category: "",
    status: "draft",
    seo: {
      metaTitle: "",
      metaDescription: "",
      keywords: [],
    },
  });

  const [tagInput, setTagInput] = useState("");
  const [keywordInput, setKeywordInput] = useState("");

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    if (name.startsWith("seo.")) {
      const seoField = name.split(".")[1];
      setFormData((prev) => ({
        ...prev,
        seo: {
          ...prev.seo,
          [seoField]: value,
        },
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && tagInput.trim()) {
      e.preventDefault();
      const newTag = tagInput.trim().toLowerCase();
      if (!formData.tags.includes(newTag)) {
        setFormData((prev) => ({
          ...prev,
          tags: [...prev.tags, newTag],
        }));
      }
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((tag) => tag !== tagToRemove),
    }));
  };

  const handleAddKeyword = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && keywordInput.trim()) {
      e.preventDefault();
      const newKeyword = keywordInput.trim().toLowerCase();
      if (!formData.seo.keywords.includes(newKeyword)) {
        setFormData((prev) => ({
          ...prev,
          seo: {
            ...prev.seo,
            keywords: [...prev.seo.keywords, newKeyword],
          },
        }));
      }
      setKeywordInput("");
    }
  };

  const handleRemoveKeyword = (keywordToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      seo: {
        ...prev.seo,
        keywords: prev.seo.keywords.filter(
          (keyword) => keyword !== keywordToRemove
        ),
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/blog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to create blog post");
      }

      const result = await response.json();
      router.push(`/admin/blog/${result.data._id}`);
    } catch (error) {
      console.error("Error creating blog post:", error);
      setError(
        error instanceof Error ? error.message : "Failed to create blog post"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAsDraft = () => {
    setFormData((prev) => ({ ...prev, status: "draft" }));
    handleSubmit(new Event("submit") as unknown as React.FormEvent);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-10">
        <p className="micro-cap text-muted-foreground">Admin / Blog / New</p>
        <h1 className="mt-3 display-lg text-foreground">
          Create New Blog Post
        </h1>
        <p className="mt-3 caption text-muted-foreground">
          Write and publish a new blog post for your portfolio
        </p>
      </div>

      {error && (
        <StatusMessage kind="error" className="mb-6">
          <p>{error}</p>
        </StatusMessage>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <section className="border border-border">
          <header className="border-b border-border px-6 py-4">
            <h2 className="display-sm text-foreground">Basic Information</h2>
          </header>
          <div className="space-y-6 p-6">
            <div className="space-y-2">
              <Label htmlFor="title" className="micro-cap text-muted-foreground">Title *</Label>
              <Input
                type="text"
                id="title"
                name="title"
                required
                value={formData.title}
                onChange={handleInputChange}
                placeholder="Enter blog post title"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="excerpt" className="micro-cap text-muted-foreground">Excerpt *</Label>
              <Textarea
                id="excerpt"
                name="excerpt"
                required
                rows={3}
                value={formData.excerpt}
                onChange={handleInputChange}
                placeholder="Brief description of the blog post"
              />
              <p className="micro-cap text-muted-foreground">
                {formData.excerpt.length}/500 characters
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="content" className="micro-cap text-muted-foreground">Content *</Label>
              <Textarea
                id="content"
                name="content"
                required
                rows={15}
                value={formData.content}
                onChange={handleInputChange}
                placeholder="Write your blog post content here..."
              />
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category" className="micro-cap text-muted-foreground">Category *</Label>
                <Input
                  type="text"
                  id="category"
                  name="category"
                  required
                  value={formData.category}
                  onChange={handleInputChange}
                  placeholder="e.g., Technology, Tutorial, Opinion"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="featuredImage" className="micro-cap text-muted-foreground">Featured Image URL</Label>
                <Input
                  type="url"
                  id="featuredImage"
                  name="featuredImage"
                  value={formData.featuredImage}
                  onChange={handleInputChange}
                  placeholder="https://example.com/image.jpg"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tags" className="micro-cap text-muted-foreground">Tags</Label>
              <Input
                type="text"
                id="tags"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder="Type a tag and press Enter"
              />
              <div className="flex flex-wrap gap-2">
                {formData.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 border border-border px-2 py-0.5 micro-cap text-foreground"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`Remove tag ${tag}`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SEO Settings */}
        <section className="border border-border">
          <header className="border-b border-border px-6 py-4">
            <h2 className="display-sm text-foreground">SEO Settings</h2>
          </header>
          <div className="space-y-6 p-6">
            <div className="space-y-2">
              <Label htmlFor="seo.metaTitle" className="micro-cap text-muted-foreground">Meta Title</Label>
              <Input
                type="text"
                id="seo.metaTitle"
                name="seo.metaTitle"
                value={formData.seo.metaTitle}
                onChange={handleInputChange}
                placeholder="SEO title (leave empty to use post title)"
              />
              <p className="micro-cap text-muted-foreground">
                {formData.seo.metaTitle.length}/60 characters
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="seo.metaDescription" className="micro-cap text-muted-foreground">Meta Description</Label>
              <Textarea
                id="seo.metaDescription"
                name="seo.metaDescription"
                rows={3}
                value={formData.seo.metaDescription}
                onChange={handleInputChange}
                placeholder="SEO description (leave empty to use excerpt)"
              />
              <p className="micro-cap text-muted-foreground">
                {formData.seo.metaDescription.length}/160 characters
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="keywords" className="micro-cap text-muted-foreground">SEO Keywords</Label>
              <Input
                type="text"
                id="keywords"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={handleAddKeyword}
                placeholder="Type a keyword and press Enter"
              />
              <div className="flex flex-wrap gap-2">
                {formData.seo.keywords.map((keyword) => (
                  <span
                    key={keyword}
                    className="inline-flex items-center gap-1.5 border border-dashed border-foreground px-2 py-0.5 micro-cap text-foreground"
                  >
                    {keyword}
                    <button
                      type="button"
                      onClick={() => handleRemoveKeyword(keyword)}
                      aria-label={`Remove keyword ${keyword}`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Actions */}
        <section className="border border-border p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full space-y-2 sm:w-48">
                <Label htmlFor="status" className="micro-cap text-muted-foreground">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      status: (value as BlogFormData["status"]) ?? "draft",
                    }))
                  }
                >
                  <SelectTrigger id="status" className="min-h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="cta"
                  size="cta"
                  onClick={() => router.back()}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="cta"
                  size="cta"
                  onClick={handleSaveAsDraft}
                  disabled={loading}
                >
                  Save as Draft
                </Button>
                <Button type="submit" variant="solid" size="cta" disabled={loading}>
                  {loading
                    ? "Saving..."
                    : formData.status === "published"
                      ? "Publish"
                      : "Save"}
                </Button>
              </div>
            </div>
        </section>
      </form>
    </div>
  );
}
