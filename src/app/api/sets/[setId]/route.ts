import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { listSets } from "@/lib/tcgdex/client";
import type { TcgdexPrintLang } from "@/lib/tcgdex/langs";

type Params = { params: Promise<{ setId: string }> };

// A set id belongs to one print pool; resolve across pools.
const SET_SEARCH_LANGS: TcgdexPrintLang[] = ["en", "zh-tw", "ja"];

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { setId } = await params;
    if (!setId) {
      return apiError(400, "INVALID_REQUEST", "error.invalid_request");
    }
    let set;
    for (const lang of SET_SEARCH_LANGS) {
      const sets = await listSets(lang);
      const found = sets.find((s) => s.id === setId);
      if (found) {
        set = found;
        break;
      }
    }
    if (!set) {
      return apiError(404, "NOT_FOUND", "set.notFound");
    }
    return NextResponse.json({
      id: set.id,
      name: set.name,
      logo: set.logo ?? null,
      cardCountOfficial: set.cardCount?.official ?? null,
      cardCountTotal: set.cardCount?.total ?? null,
    });
  } catch {
    return apiError(502, "TCGDEX_FAILED", "error.tcgdex_failed", true);
  }
}
