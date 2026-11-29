/**
 * "Can the back button safely call history.back()?"
 *
 * Primary: the Navigation API — `navigation.entries()` only lists entries of
 * this origin, so `canGoBack` is true exactly when the previous entry is
 * still on this site, and its URL names the destination.
 *
 * Fallback (browsers without the Navigation API): an in-memory flag set by
 * <NavigationTracker> once any client-side route change has happened. It
 * can't see the destination URL, so the button just says "Back".
 */

type NavEntry = { url: string | null; index: number };
type NavigationLike = {
  canGoBack: boolean;
  currentEntry: NavEntry | null;
  entries(): NavEntry[];
};

let lastPath: string | null = null;
let navigatedInApp = false;

/** Called by <NavigationTracker> on every pathname change. */
export function recordPathname(pathname: string): void {
  if (lastPath !== null && lastPath !== pathname) navigatedInApp = true;
  lastPath = pathname;
}

function getNavigation(): NavigationLike | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { navigation?: NavigationLike }).navigation;
}

export interface BackTarget {
  /** history.back() keeps the user on this site and changes the page. */
  canGoBack: boolean;
  /** Pathname of the previous entry, when the browser exposes it. */
  pathname?: string;
}

export function getBackTarget(currentPathname: string): BackTarget {
  const nav = getNavigation();
  if (nav?.currentEntry) {
    if (!nav.canGoBack) return { canGoBack: false };
    const prev = nav.entries()[nav.currentEntry.index - 1];
    if (!prev?.url) return { canGoBack: true };
    const prevPath = new URL(prev.url).pathname;
    // Same page, different hash (e.g. /#about → /#contact): going back would
    // only scroll, not leave the page — use the logical parent instead.
    if (prevPath === currentPathname) return { canGoBack: false };
    return { canGoBack: true, pathname: prevPath };
  }
  return { canGoBack: navigatedInApp };
}

/** Test hook. */
export function __resetNavigationHistory(): void {
  lastPath = null;
  navigatedInApp = false;
}
