import { formatCardRef, type TcgdexPrintLang } from "./langs";
import type {
  CardBrief,
  CardDetail,
  CardDetailDto,
  CardListItemDto,
} from "./types";

export function imageUrlFromBase(image?: string): string | undefined {
  if (!image) return undefined;
  if (image.endsWith(".webp") || image.endsWith(".png") || image.endsWith(".jpg")) {
    return image;
  }
  return `${image}/high.webp`;
}

/**
 * TCGdex list/detail sometimes omit `image` (esp. Mega-era ja `M1S`) while CDN
 * still serves art at assets.tcgdex.net/{lang}/{series}/{setId}/{localId}.
 */
export function synthesizeCatalogImageBase(
  lang: TcgdexPrintLang,
  tcgdexId: string,
  localId: string,
): string | undefined {
  const lid = displayLocalId(localId).trim();
  if (!lid || !tcgdexId.trim()) return undefined;
  const setId = tcgdexId.includes("-")
    ? tcgdexId.slice(0, tcgdexId.lastIndexOf("-"))
    : tcgdexId;
  const series = setId.match(/^([A-Za-z]+)/)?.[1];
  if (!series) return undefined;
  return `https://assets.tcgdex.net/${lang}/${series}/${setId}/${encodeURIComponent(lid)}`;
}

export function resolveCatalogImage(
  lang: TcgdexPrintLang,
  tcgdexId: string,
  localId: string,
  image?: string,
): string | undefined {
  const fromApi = imageUrlFromBase(image);
  if (fromApi) return fromApi;
  return imageUrlFromBase(
    synthesizeCatalogImageBase(lang, tcgdexId, localId),
  );
}

/** Fill brief.image from CDN convention when the API omits it. */
export function withResolvedCatalogImage(
  brief: CardBrief,
  lang: TcgdexPrintLang,
): CardBrief {
  if (brief.image?.trim()) return brief;
  const synth = synthesizeCatalogImageBase(lang, brief.id, brief.localId);
  return synth ? { ...brief, image: synth } : brief;
}

/** TCGdex may return URL-encoded localIds (e.g. "%3F" for Unown ?). */
export function displayLocalId(localId: string): string {
  try {
    return decodeURIComponent(localId);
  } catch {
    return localId;
  }
}

export function hasCatalogArt(brief: { image?: string }): boolean {
  return Boolean(brief.image?.trim());
}

function usdFromTcgplayer(tp: {
  updated?: string;
  holofoil?: { marketPrice?: number; midPrice?: number; lowPrice?: number };
  normal?: { marketPrice?: number; midPrice?: number; lowPrice?: number };
  reverseHolofoil?: {
    marketPrice?: number;
    midPrice?: number;
    lowPrice?: number;
  };
}): { priceUsd: number; priceUpdatedAt: string | null } | null {
  const foil =
    tp.holofoil?.marketPrice ??
    tp.holofoil?.midPrice ??
    tp.normal?.marketPrice ??
    tp.normal?.midPrice ??
    tp.reverseHolofoil?.marketPrice ??
    tp.reverseHolofoil?.midPrice;
  if (typeof foil === "number" && Number.isFinite(foil)) {
    return { priceUsd: foil, priceUpdatedAt: tp.updated ?? null };
  }
  return null;
}

function pickUsd(detail: CardDetail): {
  priceUsd: number | null;
  priceUpdatedAt: string | null;
} {
  const variants = detail.variants_detailed ?? [];
  for (const v of variants) {
    const tp = v.pricing?.tcgplayer;
    if (!tp) continue;
    const hit = usdFromTcgplayer(tp);
    if (hit) return hit;
  }
  const top = detail.pricing?.tcgplayer;
  if (top) {
    const hit = usdFromTcgplayer(top);
    if (hit) return hit;
  }
  return { priceUsd: null, priceUpdatedAt: null };
}

export function toListItem(
  brief: CardBrief,
  lang: TcgdexPrintLang = "en",
): CardListItemDto {
  return {
    id: formatCardRef(lang, brief.id),
    name: brief.name,
    localId: displayLocalId(brief.localId),
    imageUrl: resolveCatalogImage(lang, brief.id, brief.localId, brief.image),
    rarity: brief.rarity,
    priceUsd: null,
    printLanguage: lang,
  };
}

export function toDetailDto(
  detail: CardDetail,
  lang: TcgdexPrintLang = "en",
): CardDetailDto {
  const { priceUsd, priceUpdatedAt } = pickUsd(detail);
  return {
    id: formatCardRef(lang, detail.id),
    name: detail.name,
    localId: displayLocalId(detail.localId),
    setId: detail.set?.id,
    setName: detail.set?.name,
    imageUrl: resolveCatalogImage(
      lang,
      detail.id,
      detail.localId,
      detail.image,
    ),
    rarity: detail.rarity,
    description: detail.description,
    category: detail.category,
    illustrator: detail.illustrator,
    hp: detail.hp,
    types: detail.types,
    printLanguage: lang,
    priceUsd,
    priceSource: priceUsd != null ? "tcgdex" : undefined,
    priceUpdatedAt,
    setCardCountOfficial: detail.set?.cardCount?.official,
  };
}

export function formatUsd(amount: number | null): string | null {
  if (amount === null || !Number.isFinite(amount)) return null;
  return amount.toFixed(2);
}

/** Collector number for list tiles: `4/102` when official count known, else `4`. */
export function formatCollectorNumber(
  localId: string,
  setCardCountOfficial?: number | null,
): string {
  if (
    typeof setCardCountOfficial === "number" &&
    Number.isFinite(setCardCountOfficial) &&
    setCardCountOfficial > 0
  ) {
    return `${localId}/${setCardCountOfficial}`;
  }
  return localId;
}
