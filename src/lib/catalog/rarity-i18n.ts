import { RARITY_OPTIONS } from "@/lib/tcgdex/client";

/**
 * TCGdex rarity string (filter value) → next-intl key under `filter.*`.
 * Unknown rarities fall back to the raw English string (not hard-coded UI chrome).
 */
export const RARITY_MESSAGE_KEYS = {
  Common: "rarityCommon",
  Uncommon: "rarityUncommon",
  Rare: "rarityRare",
  "Rare Holo": "rarityRareHolo",
  "Ultra Rare": "rarityUltraRare",
  "Secret Rare": "raritySecretRare",
  "Amazing Rare": "rarityAmazingRare",
  "Illustration Rare": "rarityIllustrationRare",
  "Special Illustration Rare": "raritySpecialIllustrationRare",
  "Hyper Rare": "rarityHyperRare",
  Promo: "rarityPromo",
} as const satisfies Record<(typeof RARITY_OPTIONS)[number], string>;

export type RarityMessageKey =
  (typeof RARITY_MESSAGE_KEYS)[keyof typeof RARITY_MESSAGE_KEYS];

export function rarityMessageKey(
  rarity: string,
): RarityMessageKey | null {
  if (rarity in RARITY_MESSAGE_KEYS) {
    return RARITY_MESSAGE_KEYS[rarity as keyof typeof RARITY_MESSAGE_KEYS];
  }
  return null;
}

/** Resolve display label; unknown rarities keep the TCGdex English string. */
export function rarityDisplayLabel(
  rarity: string,
  tFilter: (key: RarityMessageKey) => string,
): string {
  const key = rarityMessageKey(rarity);
  return key ? tFilter(key) : rarity;
}

/** UI locale → TCGdex lang used for localized set *names* in filter meta. */
export function setListLangForUiLocale(
  locale: string,
): "en" | "zh-tw" | "ja" {
  if (locale === "ja") return "ja";
  if (locale === "en") return "en";
  // zh-CN UI: no zh-cn TCGdex pool; use zh-tw set names for display.
  return "zh-tw";
}
