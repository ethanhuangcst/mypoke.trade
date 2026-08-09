import { LAST_LIST_URL_KEY } from "./constants";

export function stashLastListUrl(href: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(LAST_LIST_URL_KEY, href);
  } catch {
    // ignore quota / private mode
  }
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

/** True when path is a browse/list surface worth restoring after auth. */
export function isListBrowsePath(pathname: string): boolean {
  return (
    pathname.includes("/catalog") ||
    pathname.includes("/search") ||
    pathname.includes("/sets/")
  );
}
