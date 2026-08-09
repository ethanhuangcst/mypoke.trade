import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { getCard } from "@/lib/tcgdex/client";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    if (!id) {
      return apiError(400, "INVALID_REQUEST", "error.invalid_request");
    }
    const card = await getCard(id);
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
