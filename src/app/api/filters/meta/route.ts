import { NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { listSets, RARITY_OPTIONS } from "@/lib/tcgdex/client";

export async function GET() {
  try {
    const sets = await listSets();
    return NextResponse.json({
      sets: sets.map((s) => ({ id: s.id, name: s.name })),
      rarities: [...RARITY_OPTIONS],
      printLanguages: [
        { id: "en", labelKey: "filter.printEn" },
        { id: "zh-tw", labelKey: "filter.printZhTw" },
        { id: "ja", labelKey: "filter.printJa" },
        { id: "all", labelKey: "filter.all" },
      ],
    });
  } catch {
    return apiError(502, "TCGDEX_FAILED", "error.tcgdex_failed", true);
  }
}
