/** Heuristic: true when text is mostly Latin letters (likely English body). */
export function looksPrimarilyLatin(text: string): boolean {
  const letters = text.replace(/[^a-zA-Z\u4e00-\u9fff\u3040-\u30ff]/g, "");
  if (!letters.length) return false;
  const latin = (letters.match(/[a-zA-Z]/g) ?? []).length;
  return latin / letters.length > 0.55;
}

export function summaryLocaleInstruction(locale: string | undefined): string {
  const loc = locale ?? "en";
  if (loc === "zh-CN") {
    return (
      "Write summary and sources.llm.notes in Simplified Chinese (zh-CN). " +
      "Keep NM/LP/MP/HP/DMG codes and USD numbers unchanged."
    );
  }
  if (loc === "ja") {
    return (
      "Write summary and sources.llm.notes in Japanese (ja). " +
      "Keep NM/LP/MP/HP/DMG codes and USD numbers unchanged."
    );
  }
  return "Write summary and sources.llm.notes in English.";
}
