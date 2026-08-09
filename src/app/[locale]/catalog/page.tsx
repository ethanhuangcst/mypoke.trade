import { setRequestLocale } from "next-intl/server";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";
import { parseFiltersFromSearchParams } from "@/lib/catalog/filters";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CatalogPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const spRaw = await searchParams;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(spRaw)) {
    if (typeof v === "string") sp.set(k, v);
  }
  const initialFilters = parseFiltersFromSearchParams(sp);

  return <CatalogBrowser initialFilters={initialFilters} />;
}
