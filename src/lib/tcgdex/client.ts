import { z } from "zod";
import { resolveSearchNameForLang } from "@/lib/pokemon/resolve-search-name";
import { cacheGet, cacheSet } from "./cache";
import { keepBriefsWithRealArt } from "./cdn-art";
import {
  langsForFilter,
  parseCardRef,
  parsePrintLangFilter,
  type PrintLangFilter,
  type TcgdexPrintLang,
} from "./langs";
import { toDetailDto, toListItem } from "./map";
import { parseSearchQuery } from "./parse-search-query";
import {
  cardBriefSchema,
  cardDetailSchema,
  setBriefSchema,
  type CardBrief,
  type CardDetailDto,
  type CardListItemDto,
  type SetBrief,
} from "./types";

export type ListFilters = {
  page?: number;
  pageSize?: number;
  set?: string;
  rarity?: string;
  /** Print pool filter: en · zh-tw · ja · all */
  printLang?: PrintLangFilter;
  name?: string;
  localId?: string;
};

export type ListResult = {
  items: CardListItemDto[];
  page: number;
  pageSize: number;
  hasMore: boolean;
};

const LIST_TTL = 60_000;
const DETAIL_TTL = 300_000;
const SETS_TTL = 600_000;

function baseUrl(): string {
  const raw = process.env.TCGDEX_BASE_URL;
  if (!raw) {
    throw new Error("Missing env: TCGDEX_BASE_URL");
  }
  return raw.replace(/\/$/, "");
}

async function tcgFetch(path: string): Promise<unknown> {
  const url = `${baseUrl()}${path}`;
  const res = await fetch(url, {
    // ja/zh-tw list queries can exceed 10s cold; keep under agent image_search budget.
    signal: AbortSignal.timeout(25_000),
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    const err = new Error(`TCGdex HTTP ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return res.json();
}

function buildQuery(filters: ListFilters): string {
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 24;
  const params = new URLSearchParams();
  params.set("pagination:page", String(page));
  params.set("pagination:itemsPerPage", String(pageSize));
  if (filters.set && filters.set !== "all") {
    params.set("set", filters.set);
  }
  if (filters.rarity && filters.rarity !== "all") {
    params.set("rarity", filters.rarity);
  }
  if (filters.name?.trim()) {
    params.set("name", filters.name.trim());
  }
  if (filters.localId?.trim()) {
    params.set("localId", filters.localId.trim());
  }
  return params.toString();
}

async function enrichListPrices(
  items: CardListItemDto[],
): Promise<CardListItemDto[]> {
  const concurrency = 6;
  const out = [...items];
  for (let i = 0; i < out.length; i += concurrency) {
    const slice = out.slice(i, i + concurrency);
    const enriched = await Promise.all(
      slice.map(async (item) => {
        try {
          const detail = await getCard(item.id);
          return {
            ...item,
            priceUsd: detail.priceUsd,
            priceSource:
              detail.priceUsd != null ? ("tcgdex" as const) : item.priceSource,
            setName: detail.setName ?? item.setName,
            setId: detail.setId ?? item.setId,
            setCardCountOfficial:
              detail.setCardCountOfficial ?? item.setCardCountOfficial,
          };
        } catch {
          return item;
        }
      }),
    );
    out.splice(i, enriched.length, ...enriched);
  }
  return out;
}

async function listCardsInLang(
  lang: TcgdexPrintLang,
  filters: ListFilters,
): Promise<ListResult> {
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 24;
  // zh-tw / ja briefs often omit `image`; over-fetch more to fill the grid.
  const fetchSize =
    lang === "zh-tw" || lang === "ja"
      ? Math.min(96, pageSize * 5)
      : Math.min(48, pageSize * 3);
  const qs = buildQuery({ ...filters, page, pageSize: fetchSize });
  const cacheKey = `list:v4:${lang}:${qs}:take:${pageSize}`;
  const cached = cacheGet<ListResult>(cacheKey);
  if (cached) return cached;

  const data = await tcgFetch(`/${lang}/cards?${qs}`);
  const parsed = z.array(cardBriefSchema).parse(data);
  // ADR-022: API image or CDN-verified synthesis only — artless URLs stay out of the grid.
  const withArt: CardBrief[] = await keepBriefsWithRealArt(
    parsed,
    lang,
    pageSize,
  );
  let items = withArt.map((b) => toListItem(b, lang));
  items = await enrichListPrices(items);

  const result: ListResult = {
    items,
    page,
    pageSize,
    hasMore: parsed.length >= fetchSize || withArt.length >= pageSize,
  };
  cacheSet(cacheKey, result, LIST_TTL);
  return result;
}

/**
 * Over-fetch TCGdex briefs; keep only printings with real art (ADR-022).
 */
export async function listCards(filters: ListFilters = {}): Promise<ListResult> {
  const printLang = parsePrintLangFilter(filters.printLang ?? "en");
  const langs = langsForFilter(printLang);
  if (langs.length === 1) {
    return listCardsInLang(langs[0]!, filters);
  }

  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 24;
  const perLang = await Promise.all(
    langs.map((lang) =>
      listCardsInLang(lang, { ...filters, page, pageSize }),
    ),
  );
  const merged = mergeListResults(perLang, page, pageSize);
  return merged;
}

function mergeListResults(
  parts: ListResult[],
  page: number,
  pageSize: number,
): ListResult {
  const seen = new Set<string>();
  const items: CardListItemDto[] = [];
  for (const part of parts) {
    for (const item of part.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
  }
  items.sort((a, b) => a.name.localeCompare(b.name, "ja"));
  return {
    items: items.slice(0, pageSize),
    page,
    pageSize,
    hasMore: parts.some((p) => p.hasMore) || items.length > pageSize,
  };
}

async function searchInLang(
  trimmed: string,
  lang: TcgdexPrintLang,
  filters: Omit<ListFilters, "name" | "localId">,
): Promise<ListResult> {
  const parsed = parseSearchQuery(trimmed);
  const nameRaw = parsed.name;
  const localId = parsed.localId;

  // Combined name + number (AND) — pass both to TCGdex when possible.
  if (nameRaw && localId) {
    const nameQuery = resolveSearchNameForLang(nameRaw, lang);
    const combined = await listCardsInLang(lang, {
      ...filters,
      name: nameQuery,
      localId,
    });
    if (combined.items.length > 0) return combined;
    if (nameQuery !== nameRaw) {
      const byOriginal = await listCardsInLang(lang, {
        ...filters,
        name: nameRaw,
        localId,
      });
      if (byOriginal.items.length > 0) return byOriginal;
    }
    // Fallback: name-only then filter localId client-side (API AND can be strict).
    const byName = await listCardsInLang(lang, {
      ...filters,
      name: nameQuery,
    });
    const filtered = byName.items.filter(
      (i) => (i.localId ?? "").toLowerCase() === localId.toLowerCase(),
    );
    if (filtered.length > 0) {
      return {
        items: filtered,
        page: byName.page,
        pageSize: byName.pageSize,
        hasMore: false,
      };
    }
    // Last resort: the read number matched no printing (VL/OCR often misreads
    // numbers, e.g. French Dracaufeu read as "41"). Return name-only matches
    // rather than blanking — consistent with the "soften filters before empty"
    // philosophy. Precision is preserved when the number is correct above.
    return byName.items.length > 0 ? byName : combined;
  }

  if (localId && !nameRaw) {
    return listCardsInLang(lang, { ...filters, localId });
  }

  const nameSource = nameRaw || trimmed;
  const nameQuery = resolveSearchNameForLang(nameSource, lang);
  const byName = await listCardsInLang(lang, { ...filters, name: nameQuery });
  if (byName.items.length > 0) return byName;
  if (nameQuery !== nameSource) {
    const byOriginal = await listCardsInLang(lang, {
      ...filters,
      name: nameSource,
    });
    if (byOriginal.items.length > 0) return byOriginal;
  }
  if (/^[A-Za-z0-9%-]+$/.test(trimmed) && trimmed.length <= 12) {
    return listCardsInLang(lang, { ...filters, localId: trimmed });
  }
  return byName;
}

async function searchCardsOnce(
  trimmed: string,
  filters: Omit<ListFilters, "name" | "localId">,
): Promise<ListResult> {
  const printLang = parsePrintLangFilter(filters.printLang ?? "en");
  const langs = langsForFilter(printLang);
  if (langs.length === 1) {
    return searchInLang(trimmed, langs[0]!, filters);
  }

  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 24;
  const parts = await Promise.all(
    langs.map((lang) =>
      searchInLang(trimmed, lang, { ...filters, page, pageSize }),
    ),
  );
  return mergeListResults(parts, page, pageSize);
}

/**
 * VL / OCR often misreads set codes (e.g. M1S → SV1S). When a text query
 * returns nothing under set/rarity chips, soften those filters before empty.
 */
function searchFilterAttempts(
  filters: Omit<ListFilters, "name" | "localId">,
): Omit<ListFilters, "name" | "localId">[] {
  const attempts: Omit<ListFilters, "name" | "localId">[] = [filters];
  const setOn = Boolean(filters.set && filters.set !== "all");
  const rarityOn = Boolean(filters.rarity && filters.rarity !== "all");
  if (setOn) attempts.push({ ...filters, set: "all" });
  if (rarityOn) attempts.push({ ...filters, rarity: "all" });
  if (setOn && rarityOn) {
    attempts.push({ ...filters, set: "all", rarity: "all" });
  }
  const seen = new Set<string>();
  return attempts.filter((f) => {
    const key = `${f.set ?? "all"}|${f.rarity ?? "all"}|${f.printLang ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function searchCards(
  q: string,
  filters: Omit<ListFilters, "name" | "localId"> = {},
): Promise<ListResult> {
  const trimmed = q.trim();
  if (!trimmed) {
    return listCards(filters);
  }

  let last: ListResult = {
    items: [],
    page: filters.page ?? 1,
    pageSize: filters.pageSize ?? 24,
    hasMore: false,
  };
  for (const attempt of searchFilterAttempts(filters)) {
    last = await searchCardsOnce(trimmed, attempt);
    if (last.items.length > 0) return last;
  }
  return last;
}

export async function getCard(id: string): Promise<CardDetailDto> {
  const { lang, tcgdexId } = parseCardRef(id);
  const cacheKey = `card:v2:${lang}:${tcgdexId}`;
  const cached = cacheGet<CardDetailDto>(cacheKey);
  if (cached) return cached;
  const data = await tcgFetch(
    `/${lang}/cards/${encodeURIComponent(tcgdexId)}`,
  );
  const parsed = cardDetailSchema.parse(data);
  const dto = toDetailDto(parsed, lang);
  cacheSet(cacheKey, dto, DETAIL_TTL);
  return dto;
}

export async function listSets(
  lang: TcgdexPrintLang = "en",
): Promise<SetBrief[]> {
  const cacheKey = `sets:${lang}`;
  const cached = cacheGet<SetBrief[]>(cacheKey);
  if (cached) return cached;
  const data = await tcgFetch(`/${lang}/sets`);
  const parsed = z.array(setBriefSchema).parse(data);
  const sorted = [...parsed].sort((a, b) =>
    a.name.localeCompare(
      b.name,
      lang === "ja" ? "ja" : lang === "zh-tw" ? "zh-Hant" : "en",
    ),
  );
  cacheSet(cacheKey, sorted, SETS_TTL);
  return sorted;
}

/** Common English-pool rarities for filter chips (stable labels). */
export const RARITY_OPTIONS = [
  "Common",
  "Uncommon",
  "Rare",
  "Rare Holo",
  "Ultra Rare",
  "Secret Rare",
  "Amazing Rare",
  "Illustration Rare",
  "Special Illustration Rare",
  "Hyper Rare",
  "Promo",
] as const;
