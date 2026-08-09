import type { PrintLangFilter } from "@/lib/tcgdex/langs";

export type FilterableCopy = {
  card: {
    setId?: string;
    rarity?: string;
    printLanguage: string;
  } | null;
};

export function filterEnrichedCopies<T extends FilterableCopy>(
  items: T[],
  opts: {
    set?: string;
    rarity?: string;
    printFilter: PrintLangFilter;
  },
): T[] {
  return items.filter((item) => {
    if (!item.card) {
      if (opts.set && opts.set !== "all") return false;
      if (opts.rarity && opts.rarity !== "all") return false;
      if (opts.printFilter !== "all") return false;
      return true;
    }
    if (opts.set && opts.set !== "all" && item.card.setId !== opts.set) {
      return false;
    }
    if (
      opts.rarity &&
      opts.rarity !== "all" &&
      (item.card.rarity ?? "") !== opts.rarity
    ) {
      return false;
    }
    if (
      opts.printFilter !== "all" &&
      item.card.printLanguage !== opts.printFilter
    ) {
      return false;
    }
    return true;
  });
}
