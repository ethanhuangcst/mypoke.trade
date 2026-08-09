import type { UiLocale } from "@/agent/types";

/** Translate English print facts when the UI locale is zh-CN or ja. */
export function shouldTranslateCard(
  locale: string,
  printLanguage: string,
): boolean {
  if (printLanguage !== "en") return false;
  return locale === "zh-CN" || locale === "ja";
}

export function isUiLocale(value: string): value is UiLocale {
  return value === "zh-CN" || value === "ja" || value === "en";
}
