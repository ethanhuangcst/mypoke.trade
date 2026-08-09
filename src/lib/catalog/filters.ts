import {
  parsePrintLangFilter,
  type PrintLangFilter,
} from "@/lib/tcgdex/langs";

export type CatalogFilters = {
  set: string;
  rarity: string;
  printLang: PrintLangFilter;
};

export const DEFAULT_FILTERS: CatalogFilters = {
  set: "all",
  rarity: "all",
  printLang: "en",
};

export function filtersToSearchParams(
  filters: CatalogFilters,
  extra?: Record<string, string | undefined>,
): URLSearchParams {
  const sp = new URLSearchParams();
  if (filters.set !== "all") sp.set("set", filters.set);
  if (filters.rarity !== "all") sp.set("rarity", filters.rarity);
  sp.set("printLang", filters.printLang);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== "") sp.set(k, v);
    }
  }
  return sp;
}

export function parseFiltersFromSearchParams(
  sp: URLSearchParams,
): CatalogFilters {
  return {
    set: sp.get("set") || "all",
    rarity: sp.get("rarity") || "all",
    printLang: parsePrintLangFilter(sp.get("printLang")),
  };
}
