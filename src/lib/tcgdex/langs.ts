/** TCGdex REST language path segments we query for print pools. */
export const TCGDEX_PRINT_LANGS = ["en", "zh-tw", "ja"] as const;

export type TcgdexPrintLang = (typeof TCGDEX_PRINT_LANGS)[number];

export type PrintLangFilter = TcgdexPrintLang | "all";

const PREFIXED_LANGS = ["zh-tw", "ja"] as const satisfies readonly TcgdexPrintLang[];

export function isTcgdexPrintLang(value: string): value is TcgdexPrintLang {
  return (TCGDEX_PRINT_LANGS as readonly string[]).includes(value);
}

export function parsePrintLangFilter(
  value: string | null | undefined,
): PrintLangFilter {
  if (value === "all" || value === "zh-tw" || value === "ja") return value;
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
  if (printLang === "all") return ["en", "zh-tw", "ja"];
  return [printLang];
}

export function collatorLocaleForPrintLang(
  printLang: PrintLangFilter | string,
): string {
  if (printLang === "ja") return "ja";
  if (printLang === "zh-tw" || printLang === "all") return "zh-Hant";
  return "en";
}
