/** Stable short hash for translate cache keys (fields content). */
export function hashTranslateFields(fields: Record<string, string>): string {
  const keys = Object.keys(fields).sort();
  const payload = keys.map((k) => `${k}=${fields[k] ?? ""}`).join("\n");
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
