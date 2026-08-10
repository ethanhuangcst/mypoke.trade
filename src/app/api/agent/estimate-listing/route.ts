import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { uiLocaleSchema } from "@/agent/schemas";
import { apiError } from "@/lib/api/errors";
import { estimateListing } from "@/lib/agent/client";

const bodySchema = z.object({
  tcgdexCardId: z.string().min(1),
  locale: uiLocaleSchema.optional(),
});

/**
 * Public BFF for catalog AI listing fill (APP-PRICE-001).
 * Does not require a session — prices are shown on browse surfaces.
 * Browser never talks to the Agent port directly.
 */
export async function POST(request: NextRequest) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }

  const { tcgdexCardId, locale } = parsed.data;
  const result = await estimateListing({
    tcgdex_card_id: tcgdexCardId,
    locale,
  });

  if (!result.ok) {
    if (result.error_code === "LISTING_EXISTS") {
      return NextResponse.json(
        {
          ok: false,
          error_code: "LISTING_EXISTS",
          message_key: result.message_key,
          listing_usd: result.listing_usd,
          priceSource: "tcgdex",
        },
        { status: 409 },
      );
    }
    return apiError(
      502,
      result.error_code,
      result.message_key || "error.agent.estimate_listing_failed",
      result.retryable,
    );
  }

  return NextResponse.json({
    ok: true,
    value_usd: result.result.value_usd,
    currency: result.result.currency,
    summary: result.result.summary,
    sources: result.result.sources,
    disclaimer_key: result.result.disclaimer_key,
    confidence: result.result.confidence,
    priceSource: "ai" as const,
  });
}
