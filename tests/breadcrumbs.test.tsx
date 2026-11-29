// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { breadcrumbJsonLd, buildCrumbs, labelForPath, parentOf } from "@/lib/breadcrumbs";
import { __resetNavigationHistory, getBackTarget, recordPathname } from "@/lib/navigationHistory";

const back = vi.fn();
const push = vi.fn();
let pathname = "/blog/some-post";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back, push, replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => pathname,
}));

const { default: Breadcrumbs } = await import("@/components/ui/Breadcrumbs");
const { default: BackButton } = await import("@/components/ui/BackButton");

function setNavigation(entries: string[] | null, index = entries ? entries.length - 1 : 0) {
  if (entries === null) {
    delete (window as unknown as { navigation?: unknown }).navigation;
    return;
  }
  const list = entries.map((url, i) => ({ url, index: i }));
  (window as unknown as { navigation: unknown }).navigation = {
    canGoBack: index > 0,
    currentEntry: list[index],
    entries: () => list,
  };
}

afterEach(() => {
  cleanup();
  back.mockClear();
  push.mockClear();
  setNavigation(null);
  __resetNavigationHistory();
  pathname = "/blog/some-post";
});

describe("buildCrumbs", () => {
  it("maps public routes", () => {
    expect(buildCrumbs("/")).toEqual([{ label: "Home", href: "/" }]);
    expect(buildCrumbs("/blog")).toEqual([
      { label: "Home", href: "/" },
      { label: "Journal", href: "/blog" },
    ]);
    expect(buildCrumbs("/vitals/").map((c) => c.label)).toEqual(["Home", "Vitals"]);
    expect(buildCrumbs("/dev-metrics?x=1").map((c) => c.label)).toEqual(["Home", "Dev Metrics"]);
  });

  it("skips namespace segments that have no page", () => {
    expect(buildCrumbs("/blog/category/web-dev")).toEqual([
      { label: "Home", href: "/" },
      { label: "Journal", href: "/blog" },
      { label: "Web Dev", href: "/blog/category/web-dev" },
    ]);
    expect(buildCrumbs("/blog/tag/typescript").at(-1)).toEqual({ label: "#typescript", href: "/blog/tag/typescript" });
  });

  it("supports a custom root, label overrides and current label", () => {
    const opts = { root: { label: "Admin", href: "/admin" }, labels: { "/admin/contact": "Contact Messages" } };
    expect(buildCrumbs("/admin", opts)).toEqual([{ label: "Admin", href: "/admin" }]);
    expect(buildCrumbs("/admin/contact", opts).at(-1)?.label).toBe("Contact Messages");
    expect(buildCrumbs("/admin/blog/new", opts).map((c) => c.label)).toEqual(["Admin", "Blog", "New post"]);
    expect(buildCrumbs("/admin/blog/507f1f77bcf86cd799439011", opts).map((c) => c.label)).toEqual([
      "Admin",
      "Blog",
      "Edit post",
    ]);
    expect(buildCrumbs("/blog/x", { current: "A Real Title" }).at(-1)?.label).toBe("A Real Title");
  });

  it("derives parent, labels and JSON-LD", () => {
    const crumbs = buildCrumbs("/blog/tag/go");
    expect(parentOf(crumbs)).toEqual({ label: "Journal", href: "/blog" });
    expect(parentOf(buildCrumbs("/"))).toBeUndefined();
    expect(labelForPath("/blog")).toBe("Journal");
    expect(labelForPath("/")).toBe("Home");
    const ld = breadcrumbJsonLd(crumbs);
    expect(ld["@type"]).toBe("BreadcrumbList");
    expect(ld.itemListElement).toHaveLength(3);
    expect(ld.itemListElement[1]).toEqual({
      "@type": "ListItem",
      position: 2,
      name: "Journal",
      item: "https://example.test/blog",
    });
  });
});

describe("getBackTarget", () => {
  it("uses the Navigation API when present", () => {
    setNavigation(["https://example.test/blog?q=go", "https://example.test/blog/post"]);
    expect(getBackTarget("/blog/post")).toEqual({ canGoBack: true, pathname: "/blog" });
    setNavigation(["https://example.test/blog/post"]);
    expect(getBackTarget("/blog/post")).toEqual({ canGoBack: false });
    // Hash-only history (same page) is not a real "back".
    setNavigation(["https://example.test/#about", "https://example.test/#contact"]);
    expect(getBackTarget("/")).toEqual({ canGoBack: false });
  });

  it("falls back to the in-memory route tracker", () => {
    recordPathname("/blog/post");
    expect(getBackTarget("/blog/post").canGoBack).toBe(false);
    recordPathname("/vitals");
    expect(getBackTarget("/vitals").canGoBack).toBe(true);
  });
});

describe("<Breadcrumbs>", () => {
  it("renders an accessible trail with the current page marked", () => {
    render(<Breadcrumbs crumbs={buildCrumbs("/blog/category/go")} />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumbs" });
    const links = nav.querySelectorAll("ol > li > a");
    expect(links).toHaveLength(3);
    expect(links[2]).toHaveAttribute("aria-current", "page");
    expect(links[0]).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: /back to journal/i })).toHaveAttribute("href", "/blog");
  });

  it("omits the back button when asked or when there is no parent", () => {
    const { rerender } = render(<Breadcrumbs crumbs={buildCrumbs("/blog")} back={false} />);
    expect(screen.queryByRole("link", { name: /^back/i })).toBeNull();
    rerender(<Breadcrumbs crumbs={buildCrumbs("/")} />);
    expect(screen.queryByRole("link", { name: /^back/i })).toBeNull();
  });
});

describe("<BackButton>", () => {
  const fallback = { label: "Journal", href: "/blog" };

  it("goes back through history when the previous entry is on-site", async () => {
    setNavigation(["https://example.test/vitals", "https://example.test/blog/some-post"]);
    render(<BackButton fallback={fallback} />);
    const link = screen.getByRole("link");
    await waitFor(() => expect(link).toHaveAccessibleName("Back to Vitals"));
    fireEvent.click(link);
    expect(back).toHaveBeenCalledOnce();
  });

  it("lets the parent link navigate on a direct visit", () => {
    setNavigation(["https://example.test/blog/some-post"]);
    render(<BackButton fallback={fallback} />);
    const link = screen.getByRole("link", { name: "Back to Journal" });
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    link.dispatchEvent(event);
    expect(back).not.toHaveBeenCalled();
  });

  it("never hijacks modified clicks", () => {
    setNavigation(["https://example.test/vitals", "https://example.test/blog/some-post"]);
    render(<BackButton fallback={fallback} />);
    fireEvent.click(screen.getByRole("link"), { metaKey: true });
    expect(back).not.toHaveBeenCalled();
  });
});

beforeEach(() => {
  pathname = "/blog/some-post";
});
