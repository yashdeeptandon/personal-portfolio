// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ShareBar from "@/components/blog/ShareBar";
import TableOfContents from "@/components/blog/TableOfContents";
import PostList from "@/components/blog/PostList";
import { labelize, blogQuery, estimateMinutes } from "./helpers/format";

afterEach(cleanup);

describe("ShareBar", () => {
  it("copies the link and confirms inline", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<ShareBar url="https://example.test/blog/a" title="A post" />);
    fireEvent.click(screen.getByRole("button", { name: /copy link/i }));
    await waitFor(() => expect(screen.getByText("Link copied")).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith("https://example.test/blog/a");
    expect(screen.getByRole("link", { name: /post on x/i })).toHaveAttribute("href", expect.stringContaining("twitter.com/intent/tweet"));
    expect(screen.getByRole("link", { name: /linkedin/i })).toHaveAttribute("href", expect.stringContaining("linkedin.com/sharing"));
  });
});

describe("TableOfContents", () => {
  it("renders nested entries and hides when too short", () => {
    const { container, rerender } = render(
      <TableOfContents toc={[{ id: "h-a", text: "A", level: 2 }, { id: "h-b", text: "B", level: 3 }]} />
    );
    expect(screen.getByRole("navigation", { name: /table of contents/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "A" })).toHaveAttribute("href", "#h-a");
    expect(screen.getByRole("link", { name: "B" }).className).toContain("pl-7");
    rerender(<TableOfContents toc={[{ id: "h-a", text: "A", level: 2 }]} />);
    expect(container.querySelector("nav")).toBeNull();
  });
});

describe("PostList", () => {
  it("shows an empty state", () => {
    render(<PostList posts={[]} emptyTitle="Nothing here" />);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });
});

describe("format helpers", () => {
  it("labelizes slugs and builds query strings", () => {
    expect(labelize("web-development")).toBe("Web Development");
    expect(labelize("nextjs")).toBe("Next.js");
    expect(blogQuery({ q: "", page: 1 })).toBe("");
    expect(blogQuery({ q: "react", page: 2 })).toBe("?q=react&page=2");
    expect(estimateMinutes(450)).toBe(2);
  });
});
