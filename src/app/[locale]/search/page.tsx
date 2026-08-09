import { setRequestLocale } from "next-intl/server";
import { SearchBrowser } from "@/components/catalog/SearchBrowser";
import { parseFiltersFromSearchParams } from "@/lib/catalog/filters";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const spRaw = await searchParams;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(spRaw)) {
    if (typeof v === "string") sp.set(k, v);
  }
  const q = sp.get("q") ?? "";
  const initialFilters = parseFiltersFromSearchParams(sp);

  return <SearchBrowser initialQuery={q} initialFilters={initialFilters} />;
}
