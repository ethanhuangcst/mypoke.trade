import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import {
  RARITY_MESSAGE_KEYS,
  setListLangForUiLocale,
} from "@/lib/catalog/rarity-i18n";
import { listSets, RARITY_OPTIONS } from "@/lib/tcgdex/client";

export async function GET(req: NextRequest) {
  try {
    const locale = req.nextUrl.searchParams.get("locale") ?? "zh-CN";
    const setLang = setListLangForUiLocale(locale);
    const sets = await listSets(setLang);
    return NextResponse.json({
      sets: sets.map((s) => ({ id: s.id, name: s.name })),
      setNameLang: setLang,
      rarities: RARITY_OPTIONS.map((id) => ({
        id,
        labelKey: `filter.${RARITY_MESSAGE_KEYS[id]}`,
      })),
      printLanguages: [
        { id: "en", labelKey: "filter.printEn" },
        { id: "fr", labelKey: "filter.printFr" },
        { id: "it", labelKey: "filter.printIt" },
        { id: "de", labelKey: "filter.printDe" },
        { id: "es", labelKey: "filter.printEs" },
        { id: "pt", labelKey: "filter.printPt" },
        { id: "zh-tw", labelKey: "filter.printZhTw" },
        { id: "ja", labelKey: "filter.printJa" },
        { id: "all", labelKey: "filter.all" },
      ],
    });
  } catch {
    return apiError(502, "TCGDEX_FAILED", "error.tcgdex_failed", true);
  }
}
