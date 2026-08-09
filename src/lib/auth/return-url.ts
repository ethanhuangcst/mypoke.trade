/**
 * Allow only same-site relative paths for post-login redirect.
 * Rejects schemes, protocol-relative URLs, and backslashes.
 */
export function sanitizeReturnUrl(
  raw: string | null | undefined,
  fallback = "/catalog",
): string {
  if (!raw) return fallback;
  const value = raw.trim();
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  if (value.includes("://")) return fallback;
  if (value.includes("\\")) return fallback;
  if (value.includes("@")) return fallback;
  // Block encoded tricks that decode to protocol-relative or absolute
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || decoded.includes("://")) return fallback;
  } catch {
    return fallback;
  }
  return value;
}

/** Build login path with safe next param (locale-aware callers prepend locale). */
export function loginPathWithNext(nextPath: string): string {
  const safe = sanitizeReturnUrl(nextPath);
  const params = new URLSearchParams({ next: safe });
  return `/login?${params.toString()}`;
}
