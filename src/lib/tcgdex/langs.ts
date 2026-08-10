/** TCGdex REST language path segments we query for print pools.
 *  TCGdex supports: en, fr, it, de, es, pt, zh-tw, ja (ko is not supported, 404).
 *  `all` merges every pool below. See ADR-020. */
export const TCGDEX_PRINT_LANGS = [
  "en",
  "fr",
  "it",
  "de",
  "es",
  "pt",
  "zh-tw",
  "ja",
] as const;

export type TcgdexPrintLang = (typeof TCGDEX_PRINT_LANGS)[number];

export type PrintLangFilter = TcgdexPrintLang | "all";

/** English stays bare; every other pool is prefixed (`{lang}.{id}`) for stable refs. */
const PREFIXED_LANGS = [
  "fr",
  "it",
  "de",
  "es",
  "pt",
  "zh-tw",
  "ja",
] as const satisfies readonly TcgdexPrintLang[];

export function isTcgdexPrintLang(value: string): value is TcgdexPrintLang {
  return (TCGDEX_PRINT_LANGS as readonly string[]).includes(value);
}

export function parsePrintLangFilter(
  value: string | null | undefined,
): PrintLangFilter {
  if (value === "all") return "all";
  if (value != null && isTcgdexPrintLang(value)) return value;
  return "en";
}

/** Stable list/detail id: English stays bare; others use `{lang}.{id}`. */
export function formatCardRef(lang: TcgdexPrintLang, tcgdexId: string): string {
  if (lang === "en") return tcgdexId;
  return `${lang}.${tcgdexId}`;
}

export function parseCardRef(ref: string): {
  lang: TcgdexPrintLang;
  tcgdexId: string;
} {
  for (const lang of PREFIXED_LANGS) {
    const prefix = `${lang}.`;
    if (ref.startsWith(prefix)) {
      return { lang, tcgdexId: ref.slice(prefix.length) };
    }
  }
  return { lang: "en", tcgdexId: ref };
}

export function langsForFilter(printLang: PrintLangFilter): TcgdexPrintLang[] {
  if (printLang === "all") return [...TCGDEX_PRINT_LANGS];
  return [printLang];
}

export function collatorLocaleForPrintLang(
  printLang: PrintLangFilter | string,
): string {
  if (printLang === "ja") return "ja";
  if (printLang === "zh-tw" || printLang === "all") return "zh-Hant";
  if (printLang === "en") return "en";
  // fr / it / de / es / pt — use the pool's own locale for collation
  return printLang;
}
