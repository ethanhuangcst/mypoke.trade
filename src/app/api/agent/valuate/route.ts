import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { uiLocaleSchema } from "@/agent/schemas";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import { valuateCopy } from "@/lib/agent/client";
import { conditionCodeSchema } from "@/lib/collection/conditions";

const bodySchema = z.object({
  tcgdexCardId: z.string().min(1),
  conditionCode: conditionCodeSchema,
  locale: uiLocaleSchema.optional(),
  imageRef: z.string().min(1).optional(),
});

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }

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

  const { tcgdexCardId, conditionCode, locale, imageRef } = parsed.data;
  const result = await valuateCopy({
    tcgdex_card_id: tcgdexCardId,
    condition_code: conditionCode,
    locale,
    ...(imageRef ? { image_ref: imageRef } : {}),
  });

  if (!result.ok) {
    return apiError(
      502,
      result.error_code,
      result.message_key || "error.agent.valuate_failed",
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
  });
}
