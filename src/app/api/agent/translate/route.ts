import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { uiLocaleSchema } from "@/agent/schemas";
import { apiError } from "@/lib/api/errors";
import { translateFields } from "@/lib/agent/client";
import { hashTranslateFields } from "@/lib/agent/fields-hash";
import {
  getCachedTranslation,
  setCachedTranslation,
  translateCacheKey,
} from "@/lib/agent/translate-cache";
import { groundTranslatedFields } from "@/lib/pokemon/localize-species-name";

const bodySchema = z.object({
  fields: z.record(z.string(), z.string()),
  target_locale: uiLocaleSchema,
  source_locale: uiLocaleSchema.optional(),
  cardId: z.string().min(1).optional(),
});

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

  const { fields, target_locale, source_locale, cardId } = parsed.data;

  if (target_locale === "en") {
    return NextResponse.json({
      ok: true,
      fields: { ...fields },
      source_locale: source_locale ?? "en",
      target_locale,
    });
  }

  const fieldsHash = hashTranslateFields(fields);
  const cacheKey = translateCacheKey(
    cardId ?? "_anon",
    target_locale,
    fieldsHash,
  );
  const cached = getCachedTranslation(cacheKey);
  if (cached) {
    return NextResponse.json({
      ok: true,
      fields: groundTranslatedFields(fields, cached, target_locale),
      source_locale: source_locale ?? "en",
      target_locale,
      cached: true,
    });
  }

  try {
    const result = await translateFields({
      fields,
      target_locale,
      source_locale,
    });
    if (!result.ok) {
      return apiError(
        502,
        result.error_code,
        result.message_key || "error.agent.translate_failed",
        result.retryable,
      );
    }
    const grounded = groundTranslatedFields(
      fields,
      result.result.fields,
      target_locale,
    );
    setCachedTranslation(cacheKey, grounded);
    return NextResponse.json({
      ok: true,
      fields: grounded,
      source_locale: result.result.source_locale,
      target_locale: result.result.target_locale,
    });
  } catch {
    return apiError(502, "LLM_FAILED", "error.agent.translate_failed", true);
  }
}
