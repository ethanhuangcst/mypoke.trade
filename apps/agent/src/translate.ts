import OpenAI from "openai";
import { buildAgentMessages } from "../../../src/agent/prompts";
import {
  finishTranslationSchema,
  type FinishPayloadByTask,
} from "../../../src/agent/schemas";
import type { UiLocale } from "../../../src/agent/types";
import { extractJsonObject } from "./parse-model-json";

export type TranslateInput = {
  fields: Record<string, string>;
  source_locale?: UiLocale;
  target_locale: UiLocale;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing env: ${name}`);
  }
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

export async function runTranslate(
  input: TranslateInput,
): Promise<FinishPayloadByTask["translate"]> {
  const source_locale = input.source_locale ?? "en";
  const target_locale = input.target_locale;

  if (target_locale === "en" && source_locale === "en") {
    return {
      fields: { ...input.fields },
      source_locale,
      target_locale,
      disclaimer_key: "agent.disclaimer.translation",
    };
  }

  const baseMessages = buildAgentMessages({
    task: "translate",
    fields: input.fields,
    source_locale,
    target_locale,
  });
  const messages = [
    ...baseMessages,
    {
      role: "user" as const,
      content:
        "Reply with ONLY one JSON object for finish_translation success payload " +
        '(keys: fields, source_locale, target_locale, disclaimer_key). No prose.',
    },
  ];

  const client = createChatClient();
  const model = requireEnv("QWEN_CHAT_MODEL");
  const completion = await client.chat.completions.create({
    model,
    messages: messages.map((m) => {
      if (m.role === "system") {
        return { role: "system" as const, content: m.content };
      }
      return { role: "user" as const, content: m.content };
    }),
    temperature: 0.2,
  });

  const text = completion.choices[0]?.message?.content?.trim() ?? "";
  if (!text) {
    throw new Error("EMPTY_COMPLETION");
  }

  const parsed = extractJsonObject(text);
  // Model may wrap in { result: ... } or return finish payload directly
  const candidate =
    parsed &&
    typeof parsed === "object" &&
    "fields" in (parsed as object)
      ? parsed
      : parsed &&
          typeof parsed === "object" &&
          "result" in (parsed as object)
        ? (parsed as { result: unknown }).result
        : parsed;

  return finishTranslationSchema.parse(candidate);
}
