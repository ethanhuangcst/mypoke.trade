import OpenAI from "openai";
import { buildAgentMessages } from "../../../src/agent/prompts";
import {
  finishListingEstimateSchema,
  type FinishPayloadByTask,
} from "../../../src/agent/schemas";
import type { UiLocale } from "../../../src/agent/types";
import { getCard } from "../../../src/lib/tcgdex/client";
import {
  looksPrimarilyLatin,
  summaryLocaleInstruction,
} from "./locale-text";
import { extractJsonObject } from "./parse-model-json";
import { pokeRagRetrieve } from "./rag-client";
import { runTranslate } from "./translate";

export type EstimateListingInput = {
  tcgdex_card_id: string;
  locale?: UiLocale;
  corpus_version?: number;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

function createChatClient(): OpenAI {
  return new OpenAI({
    apiKey: requireEnv("QWEN_API_KEY"),
    baseURL: requireEnv("QWEN_BASE_URL"),
    defaultHeaders: process.env.QWEN_WORKSPACE
      ? { "X-DashScope-WorkSpace": process.env.QWEN_WORKSPACE }
      : undefined,
  });
}

/** Thrown when TCGdex already has a usable USD listing — Web must not use AI. */
export class ListingExistsError extends Error {
  readonly listingUsd: number;
  constructor(listingUsd: number) {
    super("LISTING_EXISTS");
    this.name = "ListingExistsError";
    this.listingUsd = listingUsd;
  }
}

export async function runEstimateListing(
  input: EstimateListingInput,
): Promise<FinishPayloadByTask["estimate_listing"]> {
  let card;
  try {
    card = await getCard(input.tcgdex_card_id);
  } catch (err) {
    const e = new Error("MCP_FAILED") as Error & { cause?: unknown };
    e.cause = err;
    throw e;
  }

  if (card.priceUsd != null && Number.isFinite(card.priceUsd)) {
    throw new ListingExistsError(card.priceUsd);
  }

  const rag = await pokeRagRetrieve({
    tcgdexCardId: input.tcgdex_card_id,
    purpose: "listing_estimate",
    uiLocale: input.locale,
  });

  const mcpPayload = {
    card_id: card.id,
    name: card.name,
    price_usd: card.priceUsd,
    updated_at: card.priceUpdatedAt,
    print_language: card.printLanguage,
    set_name: card.setName,
    listing_absent: true,
  };

  const ragPayload = rag.ok
    ? {
        unavailable: false,
        corpus_version: rag.data.corpusVersion,
        chunks: rag.data.chunks.map((c) => ({
          source_id: c.sourceId,
          excerpt: c.excerpt,
          topics: c.topics,
        })),
        source_ids: rag.data.chunks.map((c) => c.sourceId),
      }
    : { unavailable: true, chunks: [] as unknown[], source_ids: [] as string[] };

  const baseMessages = buildAgentMessages({
    task: "estimate_listing",
    tcgdex_card_id: input.tcgdex_card_id,
    locale: input.locale,
    corpus_version:
      input.corpus_version != null ? String(input.corpus_version) : undefined,
  });

  const messages = [
    ...baseMessages,
    {
      role: "user" as const,
      content: [
        "Tool results (deterministic orchestrator — do not call tools):",
        "",
        "### tcgdex_get_card",
        "```json",
        JSON.stringify(mcpPayload, null, 2),
        "```",
        "",
        "### poke_rag_retrieve",
        "```json",
        JSON.stringify(ragPayload, null, 2),
        "```",
        "",
        "Reply with ONLY one JSON object for finish_listing_estimate success payload.",
        "currency must be USD. price_source must be \"ai\".",
        'disclaimer_key must be "agent.disclaimer.listing_estimate".',
        "sources.mcp_listing must be null.",
        "Do not invent a condition_code. Do not claim TCGplayer Market Price.",
        summaryLocaleInstruction(input.locale),
        `Active UI locale: ${input.locale ?? "en"}`,
        ragPayload.unavailable
          ? "Set sources.rag.unavailable true and sources.rag.source_ids to []."
          : "Set sources.rag.source_ids from the retrieved chunks; unavailable false.",
      ].join("\n"),
    },
  ];

  const client = createChatClient();
  const model = requireEnv("QWEN_CHAT_MODEL");
  let text = "";
  try {
    const completion = await client.chat.completions.create({
      model,
      messages: messages.map((m) =>
        m.role === "system"
          ? { role: "system" as const, content: m.content }
          : { role: "user" as const, content: m.content },
      ),
      temperature: 0.2,
    });
    text = completion.choices[0]?.message?.content?.trim() ?? "";
  } catch (err) {
    const e = new Error("LLM_FAILED") as Error & { cause?: unknown };
    e.cause = err;
    throw e;
  }

  if (!text) throw new Error("EMPTY_COMPLETION");

  const parsed = extractJsonObject(text);
  const candidate =
    parsed &&
    typeof parsed === "object" &&
    "value_usd" in (parsed as object)
      ? parsed
      : parsed &&
          typeof parsed === "object" &&
          "result" in (parsed as object)
        ? (parsed as { result: unknown }).result
        : parsed;

  let result = finishListingEstimateSchema.parse(candidate);

  result = {
    ...result,
    price_source: "ai",
    disclaimer_key: "agent.disclaimer.listing_estimate",
    currency: "USD",
    sources: {
      ...result.sources,
      mcp_listing: null,
      rag: {
        source_ids: ragPayload.unavailable
          ? []
          : result.sources.rag.source_ids.length
            ? result.sources.rag.source_ids
            : ragPayload.source_ids,
        unavailable: ragPayload.unavailable || result.sources.rag.unavailable,
      },
    },
  };

  const locale = input.locale ?? "en";
  if (
    (locale === "zh-CN" || locale === "ja") &&
    looksPrimarilyLatin(result.summary)
  ) {
    try {
      const fields: Record<string, string> = { summary: result.summary };
      const notes = result.sources.llm?.notes;
      if (notes && looksPrimarilyLatin(notes)) {
        fields.notes = notes;
      }
      const translated = await runTranslate({
        fields,
        source_locale: "en",
        target_locale: locale,
      });
      result = {
        ...result,
        summary: translated.fields.summary ?? result.summary,
        sources: {
          ...result.sources,
          llm: {
            ...result.sources.llm,
            notes: translated.fields.notes ?? notes,
          },
        },
      };
    } catch (err) {
      console.error("[agent] estimate_listing summary localize failed", err);
    }
  }

  return result;
}
