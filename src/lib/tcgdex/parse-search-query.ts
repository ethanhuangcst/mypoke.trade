/**
 * Split search box input into AND tokens (space or `+` separators)
 * and classify collector-number vs name fragments.
 */

export type ParsedSearchQuery = {
  /** Joined non-number tokens for TCGdex `name` (may be empty). */
  name: string;
  /** First collector-number-like token for TCGdex `localId` (optional). */
  localId?: string;
  /** Original tokens after split (non-empty). */
  tokens: string[];
};

/** Collector / promo style ids: 079, 4, SWSH066, TG01, 25a */
const LOCAL_ID_RE = /^(?:\d{1,4}[A-Za-z]?|[A-Za-z]{1,6}\d{1,4}[A-Za-z]?)$/;

export function isLocalIdToken(token: string): boolean {
  const t = token.trim();
  if (!t || t.length > 12) return false;
  return LOCAL_ID_RE.test(t);
}

/** Split on whitespace and/or `+` (one or more). */
export function splitSearchTokens(q: string): string[] {
  return q
    .trim()
    .split(/[\s+]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function parseSearchQuery(q: string): ParsedSearchQuery {
  const tokens = splitSearchTokens(q);
  if (tokens.length === 0) {
    return { name: "", tokens: [] };
  }

  const nameParts: string[] = [];
  let localId: string | undefined;
  for (const token of tokens) {
    if (isLocalIdToken(token)) {
      if (!localId) localId = token;
      continue;
    }
    nameParts.push(token);
  }

  return {
    name: nameParts.join(" ").trim(),
    localId,
    tokens,
  };
}
