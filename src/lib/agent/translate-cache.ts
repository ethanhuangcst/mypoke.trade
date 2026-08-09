type Entry = { expiresAt: number; fields: Record<string, string> };

const store = new Map<string, Entry>();
const DEFAULT_TTL_MS = 5 * 60 * 1000;

export function translateCacheKey(
  cardId: string,
  locale: string,
  fieldsHash: string,
): string {
  return `translate:${cardId}:${locale}:${fieldsHash}`;
}

export function getCachedTranslation(key: string): Record<string, string> | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    store.delete(key);
    return null;
  }
  return hit.fields;
}

export function setCachedTranslation(
  key: string,
  fields: Record<string, string>,
  ttlMs = DEFAULT_TTL_MS,
): void {
  store.set(key, { fields, expiresAt: Date.now() + ttlMs });
}

/** Test helper */
export function clearTranslateCache(): void {
  store.clear();
}
