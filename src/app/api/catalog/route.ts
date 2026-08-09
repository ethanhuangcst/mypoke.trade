import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { listCards } from "@/lib/tcgdex/client";
import { parsePrintLangFilter } from "@/lib/tcgdex/langs";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
    const pageSize = Math.min(
      48,
      Math.max(1, Number(sp.get("pageSize") ?? "24") || 24),
    );
    const set = sp.get("set") ?? undefined;
    const rarity = sp.get("rarity") ?? undefined;
    const printLang = parsePrintLangFilter(sp.get("printLang"));

    const result = await listCards({
      page,
      pageSize,
      set,
      rarity,
      printLang,
    });
    return NextResponse.json(result);
  } catch (error) {
    const status =
      error instanceof Error && "status" in error
        ? Number((error as { status?: number }).status) || 502
        : 502;
    return apiError(status, "TCGDEX_FAILED", "error.tcgdex_failed", true);
  }
}
