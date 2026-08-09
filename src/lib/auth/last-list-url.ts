import { LAST_LIST_URL_KEY } from "./constants";
import { sanitizeReturnUrl } from "./return-url";

export function stashLastListUrl(href: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(LAST_LIST_URL_KEY, href);
  } catch {
    // ignore quota / private mode
  }
}

/** Stash current browse URL (pathname without locale + query) before opening a detail. */
export function stashCurrentBrowseUrl(pathname: string) {
  if (typeof window === "undefined") return;
  if (!isListBrowsePath(pathname)) return;
  const qs = window.location.search ?? "";
  stashLastListUrl(`${pathname}${qs}`);
}

/**
 * Path for dismissing card / own-edit / previous panels.
 * Prefers stashed list URL (catalog/search/set filters, or binder/want); never uses history.back.
 */
export function resolveBrowseReturnPath(fallback = "/catalog"): string {
  const peeked = peekLastListUrl();
  if (!peeked) return fallback;
  const pathOnly = peeked.split("?")[0] ?? peeked;
  if (!isListBrowsePath(pathOnly)) return fallback;
  return sanitizeReturnUrl(peeked, fallback);
}

export function consumeLastListUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = sessionStorage.getItem(LAST_LIST_URL_KEY);
    if (value) sessionStorage.removeItem(LAST_LIST_URL_KEY);
    return value;
  } catch {
    return null;
  }
}

export function peekLastListUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(LAST_LIST_URL_KEY);
  } catch {
    return null;
  }
}

/** True when path is a list surface worth restoring after dismiss / auth. */
export function isListBrowsePath(pathname: string): boolean {
  return (
    pathname.includes("/catalog") ||
    pathname.includes("/search") ||
    pathname.includes("/sets/") ||
    pathname.includes("/binder") ||
    pathname.includes("/want")
  );
}
