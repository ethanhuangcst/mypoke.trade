/**
 * UI-only card title for detail surfaces (APP-PRNT-003).
 * Agent/BFF translate responses must stay pure translations.
 */
export function formatCardDisplayName(
  printName: string,
  translatedName?: string | null,
): string {
  const print = printName.trim();
  const translated = translatedName?.trim() ?? "";
  if (!translated || translated === print) return print;
  return `${print}/${translated}`;
}
