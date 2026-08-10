import { setRequestLocale, getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { SetBrowser } from "@/components/catalog/SetBrowser";
import { routing, type AppLocale } from "@/i18n/routing";
import { listSets } from "@/lib/tcgdex/client";
import type { TcgdexPrintLang } from "@/lib/tcgdex/langs";
import { setListLangForUiLocale } from "@/lib/catalog/rarity-i18n";

type Props = {
  params: Promise<{ locale: string; setId: string }>;
};

// A set id belongs to one print pool; resolve across pools so a zh-CN user
// browsing an English card can still open that card's set page.
const SET_SEARCH_LANGS: TcgdexPrintLang[] = ["en", "zh-tw", "ja"];

export default async function SetPage({ params }: Props) {
  const { locale, setId } = await params;
  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }
  setRequestLocale(locale);

  const uiLang = setListLangForUiLocale(await getLocale());
  const searchLangs = Array.from(
    new Set<TcgdexPrintLang>([uiLang, ...SET_SEARCH_LANGS]),
  );

  let set;
  for (const lang of searchLangs) {
    const sets = await listSets(lang);
    const found = sets.find((s) => s.id === setId);
    if (found) {
      set = found;
      break;
    }
  }
  if (!set) {
    notFound();
  }

  return (
    <SetBrowser
      setId={set.id}
      setName={set.name}
      cardCountTotal={set.cardCount?.total ?? null}
      cardCountOfficial={set.cardCount?.official ?? null}
    />
  );
}
