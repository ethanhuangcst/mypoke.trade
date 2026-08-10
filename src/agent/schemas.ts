import { z } from "zod";
import {
  AGENT_ERROR_CODES,
  AGENT_TASKS,
  CONDITION_CODES,
  UI_LOCALES,
  type AgentTask,
} from "./types";

export const conditionCodeSchema = z.enum(CONDITION_CODES);

export const uiLocaleSchema = z.enum(UI_LOCALES);

export const agentTaskSchema = z.enum(AGENT_TASKS);

export const bilingualClueSchema = z.object({
  original: z.string().min(1),
  translated: z.string().optional(),
});

export const imageSearchAttackClueSchema = bilingualClueSchema.extend({
  damage: z.string().optional(),
});

export const imageSearchCluesSchema = z.object({
  name: z.string().optional(),
  /** UI-locale translation of `name` for the recognize panel. */
  nameTranslated: z.string().optional(),
  localId: z.string().optional(),
  setHint: z.string().nullable().optional(),
  rarityHint: z.string().nullable().optional(),
  finishHint: z.string().nullable().optional(),
  /** Market print pool inferred from card text/script. The VL model may return
   *  any language code it reads (e.g. `fr`, `it`); downstream maps unsupported
   *  codes to `all`/`en`, so accept a free string here rather than crashing. */
  printLanguage: z.string().optional(),
  ability: bilingualClueSchema.nullish(),
  attack: imageSearchAttackClueSchema.nullish(),
  rawText: z.array(z.string()).optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export const imageSearchCandidateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  localId: z.string().optional(),
  set: z.string().optional(),
  image: z.string().optional(),
  score: z.number().min(0).max(1).optional(),
});

export const finishImageSearchSchema = z.object({
  candidates: z.array(imageSearchCandidateSchema),
  clues: imageSearchCluesSchema,
});

export const finishConditionSuggestionSchema = z.object({
  condition_code: conditionCodeSchema,
  rationale: z.string().optional(),
  disclaimer_key: z.literal("agent.disclaimer.condition_suggestion"),
  confidence: z.number().min(0).max(1).optional(),
});

export const valuationMcpSourceSchema = z.object({
  card_id: z.string().min(1),
  price_usd: z.number().nonnegative().nullish(),
  updated_at: z.string().nullish(),
});

export const valuationRagSourceSchema = z.object({
  source_ids: z.array(z.string()),
  unavailable: z.boolean().optional(),
});

export const valuationLlmSourceSchema = z.object({
  notes: z.string().optional(),
  model: z.string().optional(),
});

export const finishValuationSchema = z.object({
  value_usd: z.number().nonnegative(),
  currency: z.literal("USD"),
  summary: z.string().min(1),
  sources: z.object({
    mcp: valuationMcpSourceSchema,
    rag: valuationRagSourceSchema,
    llm: valuationLlmSourceSchema.optional(),
  }),
  disclaimer_key: z.literal("agent.disclaimer.valuation"),
  confidence: z.number().min(0).max(1).optional(),
});

export const finishListingEstimateSchema = z.object({
  value_usd: z.number().nonnegative(),
  currency: z.literal("USD"),
  summary: z.string().min(1),
  sources: z.object({
    rag: valuationRagSourceSchema,
    llm: valuationLlmSourceSchema.optional(),
    mcp_listing: z.null(),
  }),
  price_source: z.literal("ai"),
  disclaimer_key: z.literal("agent.disclaimer.listing_estimate"),
  confidence: z.number().min(0).max(1).optional(),
});

export const finishTranslationSchema = z.object({
  fields: z.record(z.string(), z.string()),
  source_locale: uiLocaleSchema,
  target_locale: uiLocaleSchema,
  disclaimer_key: z.literal("agent.disclaimer.translation"),
});

export const agentErrorSchema = z.object({
  ok: z.literal(false),
  error_code: z.enum(AGENT_ERROR_CODES),
  retryable: z.boolean(),
  message_key: z.string().min(1),
});

const FINISH_SCHEMAS = {
  image_search: finishImageSearchSchema,
  suggest_condition: finishConditionSuggestionSchema,
  valuate: finishValuationSchema,
  estimate_listing: finishListingEstimateSchema,
  translate: finishTranslationSchema,
} as const;

export type FinishPayloadByTask = {
  image_search: z.infer<typeof finishImageSearchSchema>;
  suggest_condition: z.infer<typeof finishConditionSuggestionSchema>;
  valuate: z.infer<typeof finishValuationSchema>;
  estimate_listing: z.infer<typeof finishListingEstimateSchema>;
  translate: z.infer<typeof finishTranslationSchema>;
};

export function parseFinishPayload<T extends AgentTask>(
  task: T,
  payload: unknown,
): FinishPayloadByTask[T] {
  const schema = FINISH_SCHEMAS[task];
  return schema.parse(payload) as FinishPayloadByTask[T];
}

export function safeParseFinishPayload<T extends AgentTask>(
  task: T,
  payload: unknown,
) {
  return FINISH_SCHEMAS[task].safeParse(payload);
}
