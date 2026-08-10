/**
 * In-process TTL cache for RAG retrieve results.
 *
 * poke-rag runs as a single Node process (apps/rag/src/server.ts), so an
 * in-memory Map is sufficient for the M10 prefetch cache. If the service is
 * ever horizontally scaled, swap this for Redis (out of M10 scope).
 */

export type CachedResult<T> = {
  value: T;
  expiresAt: number;
};

const DEFAULT_TTL_MS = 5 * 60 * 1000;

const store = new Map<string, CachedResult<unknown>>();

export function defaultTtlMs(): number {
  const raw = Number(process.env.RAG_CACHE_TTL_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_TTL_MS;
}

/**
 * Build a stable cache key from a retrieve request body. Unknown/optional
 * fields collapse to "" so that a prefetch without conditionCode hits the
 * same key as a later retrieve without conditionCode.
 */
export function buildCacheKey(input: {
  tcgdexCardId: string;
  purpose: string;
  conditionCode?: string;
  printLang?: string;
  uiLocale?: string;
}): string {
  return [
    "rag:cache",
    input.tcgdexCardId,
    input.purpose,
    input.conditionCode ?? "",
    input.printLang ?? "",
    input.uiLocale ?? "",
  ].join(":");
}

export function readCache<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function writeCache<T>(key: string, value: T, ttlMs: number = defaultTtlMs()): void {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function clearCache(): void {
  store.clear();
}

export function cacheSize(): number {
  return store.size;
}
