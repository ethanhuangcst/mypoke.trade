export type FiltersMeta = {
  sets: { id: string; name: string }[];
  rarities: { id: string; labelKey: string }[];
  printLanguages: { id: string; labelKey: string }[];
  setNameLang?: string;
};

export async function fetchFiltersMeta(locale: string): Promise<FiltersMeta> {
  const res = await fetch(
    `/api/filters/meta?locale=${encodeURIComponent(locale)}`,
  );
  if (!res.ok) throw new Error("meta failed");
  return res.json();
}
