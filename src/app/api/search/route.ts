import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { searchCards } from "@/lib/tcgdex/client";
import {
  collatorLocaleForPrintLang,
  parsePrintLangFilter,
} from "@/lib/tcgdex/langs";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const q = sp.get("q") ?? "";
    const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
    const pageSize = Math.min(
      48,
      Math.max(1, Number(sp.get("pageSize") ?? "24") || 24),
    );
    const set = sp.get("set") ?? undefined;
    const rarity = sp.get("rarity") ?? undefined;
    const printLang = parsePrintLangFilter(sp.get("printLang"));

    if (!q.trim()) {
      return apiError(400, "INVALID_REQUEST", "error.invalid_request");
    }

    const result = await searchCards(q, {
      page,
      pageSize,
      set,
      rarity,
      printLang,
    });
    const collatorLocale = collatorLocaleForPrintLang(printLang);
    const items = [...result.items].sort((a, b) =>
      a.name.localeCompare(b.name, collatorLocale),
    );
    return NextResponse.json({ ...result, items });
  } catch (error) {
    const status =
      error instanceof Error && "status" in error
        ? Number((error as { status?: number }).status) || 502
        : 502;
    return apiError(status, "TCGDEX_FAILED", "error.tcgdex_failed", true);
  }
}
