import { readFile } from "node:fs/promises";
import OpenAI from "openai";
import sharp from "sharp";
import {
  imageSearchCluesSchema,
  type FinishPayloadByTask,
} from "../../../src/agent/schemas";
import { extractJsonObject } from "./parse-model-json";

export type ImageSearchClues = FinishPayloadByTask["image_search"]["clues"];

const LONG_EDGE = 1024;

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

/**
 * Vision models only. Never fall back to text-only chat models (e.g. qwen-plus):
 * they accept image_url but return confidence 0 / empty clues.
 */
function vlModel(): string {
  const dedicated = process.env.QWEN_VL_MODEL?.trim();
  if (dedicated) return dedicated;
  const chat = process.env.QWEN_CHAT_MODEL?.trim();
  if (chat && /vl/i.test(chat)) return chat;
  return "";
}

async function loadImageBytes(imageRef: string): Promise<Buffer> {
  if (imageRef.startsWith("data:")) {
    const comma = imageRef.indexOf(",");
    if (comma < 0) throw new Error("VISION_FAILED");
    return Buffer.from(imageRef.slice(comma + 1), "base64");
  }
  return readFile(imageRef);
}

export async function resizeCardImage(imageRef: string): Promise<{
  jpeg: Buffer;
  dataUrl: string;
}> {
  const input = await loadImageBytes(imageRef);
  const jpeg = await sharp(input)
    .rotate()
    .resize({
      width: LONG_EDGE,
      height: LONG_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();
  return {
    jpeg,
    dataUrl: `data:image/jpeg;base64,${jpeg.toString("base64")}`,
  };
}

function cluePrompt(uiLocale: string): string {
  const translateTo =
    uiLocale === "ja"
      ? "Japanese"
      : uiLocale === "en"
        ? "English"
        : "Simplified Chinese";
  return `You OCR Pokémon TCG card photos. Copy what is printed — do NOT guess a different Pokémon species.

Return ONLY a JSON object (no markdown):
{
  "name": string — EXACT card title as printed (same script/characters; never translate, never romanize, never swap species),
  "localId": string — prefer full collector form "041/063" when the set total is visible; else "041",
  "setHint": string | null — exact set code characters (M1S vs SV1S look alike; Mega-era often M1S with regulation I and /063),
  "rarityHint": "Common" | "Uncommon" | "Rare" | null — ONLY from a clear corner letter C/U/R (map C→Common, U→Uncommon, R→Rare). If no letter or unsure, null. NEVER invent Rare,
  "finishHint": string | null,
  "printLanguage": "en" | "zh-tw" | "ja" | "fr" | "it" | "de" | "es" | "pt" | "ko",
  "ability": { "original": string, "translated": string } | null,
  "attack": { "original": string, "translated": string, "damage": string } | null,
  "rawText": string[] — short OCR snippets; MUST include the printed title and the collector line (e.g. "041/063") when readable,
  "confidence": number between 0 and 1
}

Rules:
- "name" must match the printed title exactly and should also appear in rawText.
- Put ${translateTo} translations ONLY in ability/attack "translated" fields — never replace "name".
- Do not confuse M1S (Mega) with SV1S (Scarlet ex); use the printed code + set total.
- If unreadable: {"confidence":0,"rawText":[]} with no name.`;
}

/** Title-like OCR token (printed card name), not stage/HP chrome. */
function isPrintedTitleToken(token: string): boolean {
  const t = token.trim();
  if (t.length < 2 || t.length > 24) return false;
  if (/^(HP|タイプ|特性|技|たね)$/i.test(t)) return false;
  if (/進化$/.test(t) && t.length <= 4) return false;
  if (/^HP\s*\d+/i.test(t)) return false;
  if (/^[\d／\/.\s]+$/.test(t)) return false;
  if (/^全国/.test(t)) return false;
  // Pure katakana / hiragana title (JA cards)
  if (/^[\u30a0-\u30ff\u3040-\u309fー]{2,}$/.test(t)) return true;
  // Latin print title
  if (/^[A-Za-z][A-Za-z0-9' -]{1,}$/.test(t)) return true;
  // CJK title (zh-tw)
  if (/^[\u4e00-\u9fff]{2,8}$/.test(t)) return true;
  return false;
}

/**
 * When the model invents a species for "name" but OCR snippets still have the
 * printed title, prefer the printed title (fixes intermittent VL swaps).
 */
export function reconcileClueName(clues: ImageSearchClues): ImageSearchClues {
  const name = clues.name?.trim();
  const raw = (clues.rawText ?? []).map((s) => s.trim()).filter(Boolean);
  if (raw.length === 0) return clues;

  if (name) {
    const consistent = raw.some(
      (r) => r === name || r.includes(name) || name.includes(r),
    );
    if (consistent) return clues;
  }

  const title = raw.find(isPrintedTitleToken);
  if (!title || title === name) return clues;

  console.warn("[agent] vision name reconciled from rawText", {
    from: name,
    to: title,
  });
  return { ...clues, name: title };
}

type ChatMessage =
  | { role: "system"; content: string }
  | {
      role: "user";
      content:
        | string
        | (
            | { type: "text"; text: string }
            | { type: "image_url"; image_url: { url: string } }
          )[];
    }
  | { role: "assistant"; content: string };

export type ImageSearchExemplar = {
  file: string;
  dataUrl: string;
  clues: ImageSearchClues;
};

export type ReadCardDeps = {
  /** Single-image completion path (backward compatible). Used when no exemplars. */
  chatComplete?: (args: {
    model: string;
    dataUrl: string;
    locale?: string;
  }) => Promise<string>;
  /** Multi-turn completion path (exemplar injection). Used when exemplars present. */
  chatCompleteMessages?: (args: {
    model: string;
    messages: ChatMessage[];
    locale?: string;
  }) => Promise<string>;
  locale?: string;
  /**
   * Few-shot exemplars to prepend as ICL turns before the user's photo. Pass `[]`
   * to force single-image (baseline); `undefined` lets the caller decide (the
   * image_search handler loads them from the chosen set).
   */
  exemplars?: ImageSearchExemplar[];
};

function buildExemplarMessages(
  exemplars: ImageSearchExemplar[],
  userImageUrl: string,
  taskText: string,
): ChatMessage[] {
  const messages: ChatMessage[] = [];
  for (const ex of exemplars) {
    messages.push({
      role: "user",
      content: [
        { type: "text", text: "Reference example. Extract clues from this card." },
        { type: "image_url", image_url: { url: ex.dataUrl } },
      ],
    });
    messages.push({
      role: "assistant",
      content: JSON.stringify(ex.clues),
    });
  }
  messages.push({
    role: "user",
    content: [
      { type: "text", text: taskText },
      { type: "image_url", image_url: { url: userImageUrl } },
    ],
  });
  return messages;
}

export async function readCardFromImage(
  imageRef: string,
  deps: ReadCardDeps = {},
): Promise<ImageSearchClues> {
  let dataUrl: string;
  try {
    ({ dataUrl } = await resizeCardImage(imageRef));
  } catch {
    const err = new Error("VISION_FAILED") as Error & { cause?: unknown };
    throw err;
  }

  const model = vlModel();
  const hasChatOverride = Boolean(deps.chatComplete ?? deps.chatCompleteMessages);
  if (!model && !hasChatOverride) {
    throw new Error(
      "Missing env: QWEN_VL_MODEL (set a vision model such as qwen-vl-plus; do not use QWEN_CHAT_MODEL alone)",
    );
  }

  const locale = deps.locale ?? "zh-CN";
  const taskText = cluePrompt(locale);
  const exemplars = deps.exemplars ?? [];
  const useExemplars = exemplars.length > 0;

  const chatComplete =
    deps.chatComplete ??
    (async ({ model: m, dataUrl: url, locale: loc }) => {
      const client = createVlClient();
      const completion = await client.chat.completions.create({
        model: m,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: cluePrompt(loc ?? "zh-CN") },
              { type: "image_url", image_url: { url } },
            ],
          },
        ],
        max_completion_tokens: 1000,
        temperature: 0,
      });
      return completion.choices[0]?.message?.content ?? "";
    });

  const chatCompleteMessages =
    deps.chatCompleteMessages ??
    (async ({ model: m, messages }) => {
      const client = createVlClient();
      const completion = await client.chat.completions.create({
        model: m,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        messages: messages as any,
        max_completion_tokens: 1000,
        temperature: 0,
      });
      return completion.choices[0]?.message?.content ?? "";
    });

  let rawText: string;
  try {
    rawText = useExemplars
      ? await chatCompleteMessages({
          model,
          messages: buildExemplarMessages(exemplars, dataUrl, taskText),
          locale,
        })
      : await chatComplete({ model, dataUrl, locale });
  } catch (cause) {
    console.error("[agent] vision LLM call failed", {
      model,
      cause: cause instanceof Error ? cause.message : cause,
    });
    const err = new Error("VISION_FAILED") as Error & { cause?: unknown };
    err.cause = cause;
    throw err;
  }

  try {
    const parsed = extractJsonObject(rawText);
    const clues = reconcileClueName(imageSearchCluesSchema.parse(parsed));
    if ((clues.confidence ?? 0) === 0 && !clues.name) {
      console.warn("[agent] vision returned empty clues", {
        model,
        preview: rawText.slice(0, 240),
      });
    }
    return clues;
  } catch (cause) {
    console.error("[agent] vision JSON parse failed", {
      model,
      preview: rawText.slice(0, 240),
      cause: cause instanceof Error ? cause.message : cause,
    });
    const err = new Error("VISION_FAILED") as Error & { cause?: unknown };
    err.cause = cause;
    throw err;
  }
}

const SUPPORTED_PRINT_LANGS = new Set([
  "en",
  "fr",
  "it",
  "de",
  "es",
  "pt",
  "zh-tw",
  "ja",
]);

export function inferPrintLanguage(
  clues: ImageSearchClues,
): "en" | "zh-tw" | "ja" | "fr" | "it" | "de" | "es" | "pt" {
  // Only trust a declared language if it is a supported TCGdex pool; the VL
  // model may read an unsupported code, which downstream cannot query.
  const declared = clues.printLanguage;
  if (declared && SUPPORTED_PRINT_LANGS.has(declared)) {
    return declared as "en" | "zh-tw" | "ja" | "fr" | "it" | "de" | "es" | "pt";
  }
  const sample = [clues.name, ...(clues.rawText ?? [])].filter(Boolean).join(" ");
  if (/[\u3040-\u30ff\u31f0-\u31ff]/.test(sample)) return "ja";
  if (/[\u4e00-\u9fff]/.test(sample)) return "zh-tw";
  return "en";
}
