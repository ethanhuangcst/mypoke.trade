import { after } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { pokeRagPrefetch } from "@/lib/rag/client";
import { getCard } from "@/lib/tcgdex/client";

type Params = { params: Promise<{ id: string }> };

const UI_LOCALES = new Set(["zh-CN", "ja", "en"]);

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    if (!id) {
      return apiError(400, "INVALID_REQUEST", "error.invalid_request");
    }
    const card = await getCard(id);

    // Fire-and-forget RAG prefetch so the in-process cache is warmed for a
    // later valuate. Runs after the response is flushed via Next.js `after()`;
    // never blocks the card detail HTTP path (AGT-RAG-001 / RAG-RET-001).
    const langParam = request.nextUrl.searchParams.get("lang");
    const uiLocale = UI_LOCALES.has(langParam ?? "")
      ? (langParam as "zh-CN" | "ja" | "en")
      : undefined;
    after(() => pokeRagPrefetch({ tcgdexCardId: id, uiLocale }));

    return NextResponse.json(card);
  } catch (error) {
    const status =
      error instanceof Error && "status" in error
        ? Number((error as { status?: number }).status) || 502
        : 502;
    if (status === 404) {
      return apiError(404, "NOT_FOUND", "card.notFound");
    }
    return apiError(status, "TCGDEX_FAILED", "error.tcgdex_failed", true);
  }
}
