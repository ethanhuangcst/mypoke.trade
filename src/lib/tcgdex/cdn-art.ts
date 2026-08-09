import { cacheGet, cacheSet } from "./cache";
import type { TcgdexPrintLang } from "./langs";
import {
  imageUrlFromBase,
  synthesizeCatalogImageBase,
} from "./map";
import type { CardBrief } from "./types";

const CDN_HIT_TTL_MS = 600_000;
const CDN_MISS_TTL_MS = 120_000;
const CDN_CHECK_TIMEOUT_MS = 5_000;
const CHECK_CONCURRENCY = 8;

/**
 * Cheap existence check for a TCGdex CDN art URL (base or …/high.webp).
 * Results are cached in-process; failures fail closed (no art).
 */
export async function cdnArtExists(imageOrBaseUrl: string): Promise<boolean> {
  const url = imageUrlFromBase(imageOrBaseUrl) ?? imageOrBaseUrl.trim();
  if (!url) return false;
  const cacheKey = `cdn-art:v1:${url}`;
  const cached = cacheGet<boolean>(cacheKey);
  if (cached !== undefined) return cached;

  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(CDN_CHECK_TIMEOUT_MS),
      cache: "no-store",
    });
    const ok = res.ok;
    cacheSet(cacheKey, ok, ok ? CDN_HIT_TTL_MS : CDN_MISS_TTL_MS);
    return ok;
  } catch {
    cacheSet(cacheKey, false, CDN_MISS_TTL_MS);
    return false;
  }
}

/**
 * Keep briefs that have real art for catalog/search grids (ADR-022):
 * API `image` present, or synthesized CDN URL that responds 2xx.
 * Preserves input order; stops once `pageSize` kept.
 */
export async function keepBriefsWithRealArt(
  briefs: CardBrief[],
  lang: TcgdexPrintLang,
  pageSize: number,
): Promise<CardBrief[]> {
  if (pageSize <= 0) return [];
  const out: CardBrief[] = [];

  for (let i = 0; i < briefs.length && out.length < pageSize; ) {
    const batch = briefs.slice(i, i + CHECK_CONCURRENCY);
    i += batch.length;
    const resolved = await Promise.all(
      batch.map(async (brief) => {
        if (brief.image?.trim()) return brief;
        const synth = synthesizeCatalogImageBase(lang, brief.id, brief.localId);
        if (!synth) return null;
        if (!(await cdnArtExists(synth))) return null;
        return { ...brief, image: synth };
      }),
    );
    for (const brief of resolved) {
      if (!brief) continue;
      out.push(brief);
      if (out.length >= pageSize) break;
    }
  }

  return out;
}
