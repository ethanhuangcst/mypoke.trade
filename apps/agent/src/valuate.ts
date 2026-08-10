import OpenAI from "openai";
import { buildAgentMessages } from "../../../src/agent/prompts";
import {
  finishValuationSchema,
  type FinishPayloadByTask,
} from "../../../src/agent/schemas";
import type { ConditionCode, UiLocale } from "../../../src/agent/types";
import { getCard } from "../../../src/lib/tcgdex/client";
import {
  ListingExistsError,
  runEstimateListing,
} from "./estimate-listing";
import {
  looksPrimarilyLatin,
  summaryLocaleInstruction,
} from "./locale-text";
import { extractJsonObject } from "./parse-model-json";
import { pokeRagRetrieve } from "./rag-client";
import { runTranslate } from "./translate";

export type ValuateInput = {
  tcgdex_card_id: string;
  condition_code: ConditionCode;
  locale?: UiLocale;
  corpus_version?: number;
  image_ref?: string;
};

/** Conservative printing→condition multipliers when LLM returns an empty value. */
const CONDITION_FACTOR: Record<ConditionCode, number> = {
  NM: 1,
  LP: 0.85,
  MP: 0.65,
  HP: 0.45,
  DMG: 0.25,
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

function roundUsd(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function runValuate(
  input: ValuateInput,
): Promise<FinishPayloadByTask["valuate"]> {
  let card;
  try {
    card = await getCard(input.tcgdex_card_id);
  } catch (err) {
    const e = new Error("MCP_FAILED") as Error & { cause?: unknown };
    e.cause = err;
    throw e;
  }

  type PrintingAnchor = {
    value_usd: number;
    source: "tcgdex" | "ai";
  };
  let printingAnchor: PrintingAnchor | null =
    card.priceUsd != null && Number.isFinite(card.priceUsd)
      ? { value_usd: card.priceUsd, source: "tcgdex" }
      : null;

  // No TCGdex listing → resolve AI printing reference (same path as catalog AI估值).
  if (!printingAnchor) {
    try {
      const listing = await runEstimateListing({
        tcgdex_card_id: input.tcgdex_card_id,
        locale: input.locale,
        corpus_version: input.corpus_version,
      });
      if (listing.value_usd > 0) {
        printingAnchor = { value_usd: listing.value_usd, source: "ai" };
      }
    } catch (err) {
      if (err instanceof ListingExistsError && err.listingUsd > 0) {
        printingAnchor = { value_usd: err.listingUsd, source: "tcgdex" };
      } else {
        console.error("[agent] valuate ai_listing_anchor failed", err);
      }
    }
  }

  const rag = await pokeRagRetrieve({
    tcgdexCardId: input.tcgdex_card_id,
    conditionCode: input.condition_code,
    purpose: "valuation",
    uiLocale: input.locale,
  });

  const mcpPayload = {
    card_id: card.id,
    name: card.name,
    price_usd: card.priceUsd,
    updated_at: card.priceUpdatedAt,
    print_language: card.printLanguage,
    set_name: card.setName,
  };

  const aiListingAnchorPayload =
    printingAnchor?.source === "ai"
      ? {
          value_usd: printingAnchor.value_usd,
          price_source: "ai" as const,
          note: "Printing-level AI reference used because TCGdex USD listing is absent",
        }
      : null;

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
    task: "valuate",
    tcgdex_card_id: input.tcgdex_card_id,
    condition_code: input.condition_code,
    locale: input.locale,
    corpus_version:
      input.corpus_version != null ? String(input.corpus_version) : undefined,
    ...(input.image_ref ? { image_ref: input.image_ref } : {}),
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
        "### ai_listing_anchor",
        "```json",
        JSON.stringify(aiListingAnchorPayload, null, 2),
        "```",
        "",
        "### poke_rag_retrieve",
        "```json",
        JSON.stringify(ragPayload, null, 2),
        "```",
        "",
        "Reply with ONLY one JSON object for finish_valuation success payload.",
        "Do not change condition_code. currency must be USD.",
        'disclaimer_key must be "agent.disclaimer.valuation".',
        printingAnchor
          ? printingAnchor.source === "ai"
            ? `MCP price_usd is null. Start from ai_listing_anchor.value_usd=${printingAnchor.value_usd} and adjust for condition_code=${input.condition_code}. Do NOT return 0 solely because MCP listing is empty.`
            : `Start from MCP/tcgdex anchor ${printingAnchor.value_usd} USD and adjust for condition_code=${input.condition_code}.`
          : "No printing USD anchor is available; keep confidence low and do not invent a firm marketplace quote.",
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

  let result = finishValuationSchema.parse(candidate);

  // If the model still zeros out despite a printing anchor, apply a conservative factor.
  if (
    printingAnchor &&
    printingAnchor.value_usd > 0 &&
    (!Number.isFinite(result.value_usd) || result.value_usd <= 0)
  ) {
    const factor = CONDITION_FACTOR[input.condition_code];
    result = {
      ...result,
      value_usd: roundUsd(printingAnchor.value_usd * factor),
      sources: {
        ...result.sources,
        llm: {
          ...result.sources.llm,
          notes: [
            result.sources.llm?.notes,
            `Orchestrator fallback: ${printingAnchor.source} printing anchor ${printingAnchor.value_usd} × ${factor} for ${input.condition_code}.`,
          ]
            .filter(Boolean)
            .join(" "),
        },
      },
    };
  }

  // Enforce orchestrator facts the model must not invent away
  result = {
    ...result,
    disclaimer_key: "agent.disclaimer.valuation",
    currency: "USD",
    sources: {
      ...result.sources,
      mcp: {
        card_id: input.tcgdex_card_id,
        price_usd:
          card.priceUsd ??
          (printingAnchor?.source === "tcgdex"
            ? printingAnchor.value_usd
            : undefined) ??
          result.sources.mcp.price_usd ??
          undefined,
        updated_at:
          card.priceUpdatedAt ?? result.sources.mcp.updated_at ?? undefined,
      },
      rag: {
        source_ids: ragPayload.unavailable
          ? []
          : result.sources.rag.source_ids.length
            ? result.sources.rag.source_ids
            : ragPayload.source_ids,
        unavailable: ragPayload.unavailable || result.sources.rag.unavailable,
      },
      llm: {
        ...result.sources.llm,
        notes: [
          result.sources.llm?.notes,
          printingAnchor?.source === "ai"
            ? `Printing AI listing anchor ${printingAnchor.value_usd} USD used (no TCGdex listing).`
            : undefined,
        ]
          .filter(Boolean)
          .join(" "),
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
      console.error("[agent] valuate summary localize failed", err);
    }
  }

  return result;
}
