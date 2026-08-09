import aliasBundle from "./species-name-aliases.json";
import type { TcgdexPrintLang } from "@/lib/tcgdex/langs";

const ALIASES: Record<string, string> = aliasBundle.aliases;
const EN_TO_ZH_HANT: Record<string, string> =
  (aliasBundle as { enToZhHant?: Record<string, string> }).enToZhHant ?? {};
const EN_TO_JA: Record<string, string> =
  (aliasBundle as { enToJa?: Record<string, string> }).enToJa ?? {};

const KANA_RE = /[\u3040-\u30ff]/;
const HAN_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
const LOCALIZED_SCRIPT_RE = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;

let aliasesByLengthDesc: string[] | null = null;

function aliasKeysLongestFirst(): string[] {
  if (!aliasesByLengthDesc) {
    aliasesByLengthDesc = Object.keys(ALIASES).sort(
      (a, b) => b.length - a.length,
    );
  }
  return aliasesByLengthDesc;
}

export function needsLocalizedNameResolution(query: string): boolean {
  return LOCALIZED_SCRIPT_RE.test(query);
}

function mapLocalizedToEnglish(trimmed: string): string {
  const exact = ALIASES[trimmed];
  if (exact) return exact;

  for (const key of aliasKeysLongestFirst()) {
    if (!trimmed.startsWith(key)) continue;
    const rest = trimmed.slice(key.length).trim();
    if (rest === "" || /^[A-Za-z0-9]/.test(rest) || rest.startsWith("·")) {
      const en = ALIASES[key];
      return rest ? `${en} ${rest}` : en;
    }
  }
  return trimmed;
}

function mapEnglishSpecies(
  trimmed: string,
  table: Record<string, string>,
): string {
  const exact = table[trimmed];
  if (exact) return exact;

  const parts = trimmed.split(/\s+/);
  if (parts.length >= 1) {
    const species = parts[0] ?? "";
    const matched =
      table[species] ??
      table[species.charAt(0).toUpperCase() + species.slice(1).toLowerCase()];
    if (matched) {
      const rest = parts.slice(1).join(" ");
      return rest ? `${matched} ${rest}` : matched;
    }
  }
  return trimmed;
}

function viaEnglish(
  trimmed: string,
  table: Record<string, string>,
): string {
  const en = needsLocalizedNameResolution(trimmed)
    ? mapLocalizedToEnglish(trimmed)
    : trimmed;
  if (en === trimmed && needsLocalizedNameResolution(trimmed)) {
    return trimmed;
  }
  return mapEnglishSpecies(en, table);
}

/**
 * Map query into the name string TCGdex expects for a print-language pool.
 * - `en`: zh/ja species → English
 * - `zh-tw`: Chinese passes through; English/Japanese → Traditional Chinese
 * - `ja`: Japanese kana passes through; English/Chinese → Japanese
 */
export function resolveSearchNameForLang(
  query: string,
  lang: TcgdexPrintLang,
): string {
  const trimmed = query.trim();
  if (!trimmed) return trimmed;

  if (lang === "en") {
    if (!needsLocalizedNameResolution(trimmed)) return trimmed;
    return mapLocalizedToEnglish(trimmed);
  }

  if (lang === "zh-tw") {
    // Already Traditional/Simplified Chinese characters → keep for zh-tw search
    if (HAN_RE.test(trimmed) && !KANA_RE.test(trimmed)) return trimmed;
    return viaEnglish(trimmed, EN_TO_ZH_HANT);
  }

  // ja
  if (KANA_RE.test(trimmed) && !HAN_RE.test(trimmed)) return trimmed;
  return viaEnglish(trimmed, EN_TO_JA);
}

/** @deprecated Prefer resolveSearchNameForLang(query, "en") */
export function resolveSearchName(query: string): string {
  return resolveSearchNameForLang(query, "en");
}
