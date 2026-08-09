import OpenAI from "openai";
import { buildAgentMessages } from "../../../src/agent/prompts";
import {
  finishValuationSchema,
  type FinishPayloadByTask,
} from "../../../src/agent/schemas";
import type { ConditionCode, UiLocale } from "../../../src/agent/types";
import { getCard } from "../../../src/lib/tcgdex/client";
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
        "### poke_rag_retrieve",
        "```json",
        JSON.stringify(ragPayload, null, 2),
        "```",
        "",
        "Reply with ONLY one JSON object for finish_valuation success payload.",
        "Do not change condition_code. currency must be USD.",
        'disclaimer_key must be "agent.disclaimer.valuation".',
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
          card.priceUsd ?? result.sources.mcp.price_usd ?? undefined,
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
