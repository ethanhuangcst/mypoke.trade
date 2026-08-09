import OpenAI from "openai";
import { buildAgentMessages } from "../../../src/agent/prompts";
import {
  finishConditionSuggestionSchema,
  type FinishPayloadByTask,
} from "../../../src/agent/schemas";
import type { UiLocale } from "../../../src/agent/types";
import { getGradingExemplars, type GradingExemplar } from "./grading-exemplars";
import { extractJsonObject } from "./parse-model-json";
import { resizeCardImage } from "./vision";

export type SuggestConditionInput = {
  image_ref: string;
  locale?: UiLocale;
  /** Omit a specific exemplar file from the few-shot set (leave-one-out eval). */
  exclude_exemplar_file?: string;
};

type MessageContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

type ChatMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string | MessageContentPart[] }
  | { role: "assistant"; content: string };

export type SuggestConditionDeps = {
  /** Override exemplars; pass `[]` to force text-only. Undefined → load from disk. */
  exemplars?: GradingExemplar[];
  chatComplete?: (args: {
    model: string;
    messages: ChatMessage[];
    locale?: string;
  }) => Promise<string>;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

function createVlClient(): OpenAI {
  return new OpenAI({
    apiKey: requireEnv("QWEN_API_KEY"),
    baseURL: requireEnv("QWEN_BASE_URL"),
    defaultHeaders: process.env.QWEN_WORKSPACE
      ? { "X-DashScope-WorkSpace": process.env.QWEN_WORKSPACE }
      : undefined,
  });
}

function vlModel(): string {
  const dedicated = process.env.QWEN_VL_MODEL?.trim();
  if (dedicated) return dedicated;
  const chat = process.env.QWEN_CHAT_MODEL?.trim();
  if (chat && /vl/i.test(chat)) return chat;
  return "";
}

function buildFewShotMessages(
  systemPrompt: string,
  taskPrompt: string,
  userImageUrl: string,
  exemplars: GradingExemplar[],
): ChatMessage[] {
  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }];

  for (const ex of exemplars) {
    messages.push({
      role: "user",
      content: [
        {
          type: "text",
          text: `Reference example. What condition is this card?`,
        },
        { type: "image_url", image_url: { url: ex.dataUrl } },
      ],
    });
    messages.push({
      role: "assistant",
      content: `${ex.grade}. ${ex.note}`.trim(),
    });
  }

  messages.push({
    role: "user",
    content: [
      { type: "text", text: taskPrompt },
      { type: "image_url", image_url: { url: userImageUrl } },
    ],
  });
  return messages;
}

export async function runSuggestCondition(
  input: SuggestConditionInput,
  deps: SuggestConditionDeps = {},
): Promise<FinishPayloadByTask["suggest_condition"]> {
  let dataUrl: string;
  try {
    ({ dataUrl } = await resizeCardImage(input.image_ref));
  } catch (err) {
    const e = new Error("VISION_FAILED") as Error & { cause?: unknown };
    e.cause = err;
    throw e;
  }

  const model = vlModel();
  if (!model && !deps.chatComplete) {
    throw new Error(
      "Missing env: QWEN_VL_MODEL (set a vision model such as qwen-vl-plus; do not use QWEN_CHAT_MODEL alone)",
    );
  }

  const locale = input.locale ?? "zh-CN";
  // Do NOT embed the raw image_ref (may be a large base64 data URL) into the text
  // prompt — it would bloat the text beyond the model's input length limit and
  // the image is already attached as multimodal content. Use a placeholder.
  const baseMessages = buildAgentMessages({
    task: "suggest_condition",
    image_ref: "<image attached>",
    locale,
  });
  const systemPrompt = baseMessages[0]!.content;
  const taskPrompt = baseMessages
    .filter((msg) => msg.role === "user")
    .map((msg) => msg.content)
    .join("\n\n");

  const exemplars =
    deps.exemplars === undefined
      ? await getGradingExemplars({
          exclude: input.exclude_exemplar_file,
        })
      : deps.exemplars;
  const messages = buildFewShotMessages(systemPrompt, taskPrompt, dataUrl, exemplars);

  const chatComplete =
    deps.chatComplete ??
    (async ({ model: m, messages: msgs }) => {
      const client = createVlClient();
      const completion = await client.chat.completions.create({
        model: m,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        messages: msgs as any,
        max_completion_tokens: 600,
        temperature: 0,
      });
      return completion.choices[0]?.message?.content ?? "";
    });

  let rawText: string;
  try {
    rawText = await chatComplete({ model, messages, locale });
  } catch (cause) {
    console.error("[agent] suggest_condition LLM call failed", {
      model,
      exemplars: exemplars.length,
      cause: cause instanceof Error ? cause.message : cause,
    });
    const err = new Error("VISION_FAILED") as Error & { cause?: unknown };
    err.cause = cause;
    throw err;
  }

  if (!rawText.trim()) throw new Error("EMPTY_COMPLETION");

  let parsed: unknown;
  try {
    parsed = extractJsonObject(rawText);
  } catch (cause) {
    console.error("[agent] suggest_condition JSON parse failed", {
      preview: rawText.slice(0, 240),
      cause: cause instanceof Error ? cause.message : cause,
    });
    const err = new Error("VISION_FAILED") as Error & { cause?: unknown };
    err.cause = cause;
    throw err;
  }
  const candidate =
    parsed &&
    typeof parsed === "object" &&
    "condition_code" in (parsed as object)
      ? parsed
      : parsed &&
          typeof parsed === "object" &&
          "result" in (parsed as object)
        ? (parsed as { result: unknown }).result
        : parsed;

  return finishConditionSuggestionSchema.parse(candidate);
}
