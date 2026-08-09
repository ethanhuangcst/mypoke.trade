import aliasBundle from "./species-name-aliases.json";

const EN_TO_ZH_HANS: Record<string, string> =
  (aliasBundle as { enToZhHans?: Record<string, string> }).enToZhHans ?? {};
const EN_TO_JA: Record<string, string> =
  (aliasBundle as { enToJa?: Record<string, string> }).enToJa ?? {};

function lookupSpecies(
  englishName: string,
  table: Record<string, string>,
): string | null {
  const trimmed = englishName.trim();
  if (!trimmed) return null;

  const exact = table[trimmed];
  if (exact) return exact;

  const parts = trimmed.split(/\s+/);
  const species = parts[0] ?? "";
  const normalized =
    species.charAt(0).toUpperCase() + species.slice(1).toLowerCase();
  const matched = table[species] ?? table[normalized];
  if (!matched) return null;

  const rest = parts.slice(1).join(" ");
  return rest ? `${matched} ${rest}` : matched;
}

/**
 * Map an English print species name to a UI-locale display name via PokeAPI tables.
 * Returns null when no species match (Trainer/Energy/unknown) — keep LLM/source text.
 */
export function localizeSpeciesDisplayName(
  englishName: string,
  locale: "zh-CN" | "ja",
): string | null {
  const table = locale === "ja" ? EN_TO_JA : EN_TO_ZH_HANS;
  return lookupSpecies(englishName, table);
}

/**
 * Prefer PokeAPI species names for `fields.name` after Agent translate.
 * Prevents LLM swapping species (e.g. Surskit → 小球飞鱼 / Mantyke).
 */
export function groundTranslatedFields(
  sourceFields: Record<string, string>,
  translatedFields: Record<string, string>,
  targetLocale: string,
): Record<string, string> {
  if (targetLocale !== "zh-CN" && targetLocale !== "ja") {
    return translatedFields;
  }
  const sourceName = sourceFields.name;
  if (!sourceName) return translatedFields;

  const grounded = localizeSpeciesDisplayName(sourceName, targetLocale);
  if (!grounded) return translatedFields;

  return { ...translatedFields, name: grounded };
}
