"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  HomeIcon,
  DocumentTextIcon,
  FolderIcon,
  ChatBubbleLeftRightIcon,
  EnvelopeIcon,
  UsersIcon,
  ChartBarIcon,
  PhotoIcon,
  Cog6ToothIcon,
  HeartIcon,
} from "@heroicons/react/24/outline";
import { LogOut, Menu, X } from "lucide-react";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { buildCrumbs } from "@/lib/breadcrumbs";

const navigation = [
  { name: "Dashboard", href: "/admin", icon: HomeIcon },
  { name: "Blog", href: "/admin/blog", icon: DocumentTextIcon },
  { name: "Projects", href: "/admin/projects", icon: FolderIcon },
  {
    name: "Contact Messages",
    href: "/admin/contact",
    icon: ChatBubbleLeftRightIcon,
  },
  { name: "Newsletter", href: "/admin/newsletter", icon: EnvelopeIcon },
  { name: "Testimonials", href: "/admin/testimonials", icon: UsersIcon },
  { name: "Analytics", href: "/admin/analytics", icon: ChartBarIcon },
  { name: "Media", href: "/admin/media", icon: PhotoIcon },
  { name: "Health Data", href: "/admin/health", icon: HeartIcon },
  { name: "Settings", href: "/admin/settings", icon: Cog6ToothIcon },
];

const ADMIN_ROOT = { label: "Admin", href: "/admin" };
// Sidebar names double as crumb labels so the two never drift.
const ADMIN_LABELS: Record<string, string> = Object.fromEntries(
  navigation.filter((item) => item.href !== "/admin").map((item) => [item.href, item.name])
);

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Handle mounting to prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Skip authentication checks for login page
  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginPage) return; // Skip auth checks for login page
    if (status === "loading") return; // Still loading

    if (!session) {
      router.push("/admin/login");
      return;
    }

    // UX only — every admin API enforces role + MFA on the server.
    if (session.user?.role !== "admin" || !session.user?.mfa) {
      router.push("/admin/login");
      return;
    }
  }, [session, status, router, isLoginPage]);

  const handleSignOut = async () => {
    await signOut({ callbackUrl: "/admin/login" });
  };

  // For login page, just render the children without layout
  if (isLoginPage) {
    return <>{children}</>;
  }

  // Prevent hydration mismatch by not rendering until mounted
  if (!mounted || status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <span className="inline-flex items-center gap-3 micro-cap text-muted-foreground" role="status">
          <span aria-hidden className="block size-2.5 bg-foreground animate-blink" />
          Loading
        </span>
      </div>
    );
  }

  if (!session || session.user?.role !== "admin" || !session.user?.mfa) {
    return null; // Will redirect in useEffect
  }

  const isActivePath = (href: string) =>
    pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));

  const currentName =
    navigation.find((item) => isActivePath(item.href))?.name || "Admin Dashboard";
  const crumbs = buildCrumbs(pathname, { root: ADMIN_ROOT, labels: ADMIN_LABELS });

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Mobile sidebar */}
      <div
        className={cn("fixed inset-0 z-40 flex md:hidden", sidebarOpen ? "" : "hidden")}
        role="dialog"
        aria-modal="true"
        aria-label="Admin navigation"
      >
        <div
          className="fixed inset-0 bg-background/80"
          aria-hidden
          onClick={() => setSidebarOpen(false)}
        />
        <div className="relative flex w-full max-w-xs flex-1 flex-col border-r border-border bg-background">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute top-3 right-3 z-10 flex size-11 items-center justify-center border border-border text-foreground transition-colors hover:border-foreground"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="size-5" aria-hidden />
          </button>
          {renderSidebar()}
        </div>
      </div>

      {/* Static sidebar for desktop */}
      <div className="hidden md:flex md:shrink-0" data-admin-chrome>
        <div className="flex w-64 flex-col">{renderSidebar()}</div>
      </div>

      {/* Main content */}
      <div className="flex w-0 flex-1 flex-col overflow-hidden">
        {/* Top navigation */}
        <div className="relative z-10 flex h-16 shrink-0 border-b border-border bg-background" data-admin-chrome>
          <button
            type="button"
            aria-label="Open navigation"
            className="flex w-16 items-center justify-center border-r border-border text-foreground md:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="size-5" aria-hidden />
          </button>
          <div className="flex flex-1 items-center justify-between gap-4 px-4 md:px-8">
            <div className="flex min-w-0 items-center">
              <h1 className="sr-only">{currentName}</h1>
              {crumbs.length > 1 ? (
                <Breadcrumbs crumbs={crumbs} back={false} />
              ) : (
                <span className="micro-cap text-foreground">Dashboard</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <span className="hidden micro-cap text-muted-foreground sm:inline">
                {session.user?.name}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-9 items-center gap-2 border border-border px-2.5 text-foreground transition-colors hover:border-foreground"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden micro-cap lg:inline">Sign out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Page content */}
        <main className="relative flex-1 overflow-y-auto focus:outline-none">
          <div className="py-8 md:py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-8">{children}</div>
          </div>
        </main>
      </div>
      <Toaster position="bottom-right" closeButton />
    </div>
  );

  function renderSidebar() {
    return (
      <div className="flex h-0 flex-1 flex-col border-r border-border bg-background">
        <div className="flex flex-1 flex-col overflow-y-auto pt-6 pb-4">
          <div className="flex h-11 shrink-0 items-center px-6">
            <p className="display-sm text-foreground">Admin Panel</p>
          </div>
          <p className="mt-8 px-6 micro-cap text-ink-mute">Navigation</p>
          <nav className="mt-3 flex-1 border-t border-border" aria-label="Admin">
            {navigation.map((item) => {
              const isActive = isActivePath(item.href);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group relative flex min-h-11 items-center gap-3 border-b border-border px-6 micro-cap transition-colors duration-200",
                    isActive
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-y-0 left-0 w-0.5 bg-foreground transition-opacity duration-200",
                      isActive ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <item.icon className="size-4 shrink-0" aria-hidden />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-3 border-t border-border px-6 py-4">
          <div className="flex size-8 shrink-0 items-center justify-center border border-foreground">
            <span className="micro-cap text-foreground">
              {session?.user?.name?.charAt(0) || "A"}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm text-foreground">{session?.user?.name}</p>
            <p className="micro-cap text-muted-foreground">Administrator</p>
          </div>
        </div>
      </div>
    );
  }
}
