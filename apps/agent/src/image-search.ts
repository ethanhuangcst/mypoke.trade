import {
  finishImageSearchSchema,
  type FinishPayloadByTask,
} from "../../../src/agent/schemas";
import type { UiLocale } from "../../../src/agent/types";
import { searchCards } from "../../../src/lib/tcgdex/client";
import type { PrintLangFilter } from "../../../src/lib/tcgdex/langs";
import { getImageSearchExemplars } from "./image-search-exemplars";
import {
  inferPrintLanguage,
  readCardFromImage,
  type ImageSearchClues,
  type ImageSearchExemplar,
  type ReadCardDeps,
} from "./vision";

export type ImageSearchInput = {
  image_ref: string;
  locale?: UiLocale;
  /** Omit a specific exemplar file from the few-shot set (leave-one-out eval). */
  exclude_exemplar_file?: string;
};

export type ImageSearchDeps = ReadCardDeps & {
  search?: typeof searchCards;
  /** Override exemplars; pass `[]` to force single-image baseline. Undefined → load from disk. */
  exemplars?: ImageSearchExemplar[];
};

function normalizeLocalId(raw?: string): string | undefined {
  if (!raw?.trim()) return undefined;
  const trimmed = raw.trim();
  const beforeSlash = trimmed.split(/[\/／]/)[0]?.trim();
  return beforeSlash || undefined;
}

function buildQuery(clues: ImageSearchClues): string {
  const localId = normalizeLocalId(clues.localId);
  const name = clues.name?.trim();
  if (name && localId) return name;
  if (name) return name;
  if (localId) return localId;
  return "";
}

function scoreCandidate(
  clues: ImageSearchClues,
  item: { name: string; localId?: string | null; setId?: string | null },
): number {
  let score = 0.4;
  const localId = normalizeLocalId(clues.localId);
  if (localId && item.localId === localId) score += 0.35;
  if (
    clues.name &&
    item.name.toLowerCase() === clues.name.trim().toLowerCase()
  ) {
    score += 0.2;
  } else if (
    clues.name &&
    item.name.toLowerCase().includes(clues.name.trim().toLowerCase())
  ) {
    score += 0.1;
  }
  if (
    clues.setHint &&
    item.setId &&
    item.setId.toLowerCase() === clues.setHint.toLowerCase()
  ) {
    score += 0.1;
  }
  return Math.min(1, score);
}

export async function runImageSearch(
  input: ImageSearchInput,
  deps: ImageSearchDeps = {},
): Promise<FinishPayloadByTask["image_search"]> {
  let clues: ImageSearchClues;
  try {
    const exemplars =
      deps.exemplars === undefined
        ? await getImageSearchExemplars({
            exclude: input.exclude_exemplar_file,
          })
        : deps.exemplars;
    clues = await readCardFromImage(input.image_ref, {
      ...deps,
      exemplars,
      locale: input.locale ?? deps.locale ?? "zh-CN",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "VISION_FAILED") throw err;
    const e = new Error("VISION_FAILED") as Error & { cause?: unknown };
    e.cause = err;
    throw e;
  }

  const query = buildQuery(clues);
  const confidence = clues.confidence ?? 0;
  if (!query || confidence === 0) {
    const empty = finishImageSearchSchema.parse({
      candidates: [],
      clues: { ...clues, confidence: confidence || 0 },
    });
    const e = new Error("NO_MATCH") as Error & {
      result?: FinishPayloadByTask["image_search"];
    };
    e.result = empty;
    throw e;
  }

  const search = deps.search ?? searchCards;
  const printLang = inferPrintLanguage(clues) as PrintLangFilter;
  let result;
  try {
    result = await search(query, {
      printLang,
      page: 1,
      pageSize: 24,
      ...(normalizeLocalId(clues.localId)
        ? {}
        : {}),
    });
    if (result.items.length === 0 && printLang !== "all") {
      result = await search(query, { printLang: "all", page: 1, pageSize: 24 });
    }
  } catch (err) {
    // VL already succeeded — surface clues so WebApp can show recognize panel
    // and prefill text search even when TCGdex is unreachable from the agent.
    console.error("[agent] image_search MCP/search failed; returning clues only", {
      query,
      cause: err instanceof Error ? err.message : err,
    });
    return finishImageSearchSchema.parse({
      candidates: [],
      clues: {
        ...clues,
        localId: normalizeLocalId(clues.localId) ?? clues.localId,
        printLanguage: inferPrintLanguage(clues),
      },
    });
  }

  const localId = normalizeLocalId(clues.localId);
  let items = result.items;
  if (localId) {
    const exact = items.filter((i) => i.localId === localId);
    if (exact.length > 0) items = exact;
  }
  if (clues.setHint) {
    const setMatch = items.filter(
      (i) =>
        i.setId &&
        i.setId.toLowerCase() === clues.setHint!.toLowerCase(),
    );
    if (setMatch.length > 0) items = setMatch;
  }

  const candidates = items.slice(0, 12).map((item) => ({
    id: item.id,
    name: item.name,
    localId: item.localId ?? undefined,
    set: item.setName ?? item.setId ?? undefined,
    image: item.imageUrl ?? undefined,
    score: scoreCandidate(clues, item),
  }));
  candidates.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  const payload = finishImageSearchSchema.parse({
    candidates,
    clues: {
      ...clues,
      localId: localId ?? clues.localId,
      printLanguage: inferPrintLanguage(clues),
    },
  });

  if (candidates.length === 0) {
    const e = new Error("NO_MATCH") as Error & {
      result?: FinishPayloadByTask["image_search"];
    };
    e.result = payload;
    throw e;
  }

  return payload;
}
