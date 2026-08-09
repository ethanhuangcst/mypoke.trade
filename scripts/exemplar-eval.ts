/**
 * Shared eval helpers for the exemplar training job. Used by both
 * `smoke-exemplars.ts` (150 tuning leave-one-out, tuning signal) and
 * `train-exemplars.ts` (50 held-out gate + Phase 1 image_search A/B).
 *
 * Calls the real agent handlers (`runImageSearch`, `runSuggestCondition`)
 * directly — no HTTP agent server needed. Loads env via the caller.
 */
import { resolve, join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { runImageSearch } from "../apps/agent/src/image-search";
import { runSuggestCondition } from "../apps/agent/src/suggest-condition";
import { searchCards } from "../src/lib/tcgdex/client";
import {
  buildImageSearchExemplarsFromFiles,
  type ImageSearchExemplar,
} from "../apps/agent/src/image-search-exemplars";
import {
  buildGradingExemplarsFromFiles,
  type GradingExemplar,
} from "../apps/agent/src/grading-exemplars";

const NEIGHBOR: Record<string, string[]> = {
  NM: ["LP"],
  LP: ["NM", "MP"],
  MP: ["LP", "HP"],
  HP: ["MP", "DMG"],
  DMG: ["HP"],
};

export type EvalCard = { file: string; condition: string };

export type EvalResult = {
  file: string;
  hit: boolean;
  ms: number;
  predicted?: string;
  expected?: string;
  error?: string;
};

export type EvalSummary = {
  task: "image_search" | "suggest_condition";
  total: number;
  hits: number;
  hitRate: number;
  p95: number;
  errors: number;
  perTier: Record<string, { total: number; hits: number }>;
  perCard: EvalResult[];
};

export type ImageSearchGold = Map<string, string | null>; // file -> tcgdexCardId

export function readClueGoldMap(dir: string): ImageSearchGold {
  const path = join(dir, "exemplars-clue-gold.json");
  const out = new Map<string, string | null>();
  if (!existsSync(path)) return out;
  try {
    const g = JSON.parse(readFileSync(path, "utf8")) as {
      entries?: { file: string; tcgdexCardId: string | null }[];
    };
    for (const e of g.entries ?? []) out.set(e.file, e.tcgdexCardId);
  } catch {
    /* ignore */
  }
  return out;
}

export function readManifestCards(dir: string): EvalCard[] {
  const path = join(dir, "manifest.json");
  if (!existsSync(path)) return [];
  const m = JSON.parse(readFileSync(path, "utf8")) as {
    cards: { file: string; condition: string; origin?: string }[];
  };
  return m.cards.map((c) => ({ file: c.file, condition: c.condition }));
}

export function readSplit(dir: string): { heldOut: string[]; tuning: string[] } {
  const path = join(dir, "exemplars-split.json");
  if (!existsSync(path)) return { heldOut: [], tuning: [] };
  const s = JSON.parse(readFileSync(path, "utf8")) as { heldOut: string[]; tuning: string[] };
  return { heldOut: s.heldOut ?? [], tuning: s.tuning ?? [] };
}

function p95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)]!;
}

function summarize(
  task: "image_search" | "suggest_condition",
  cards: EvalCard[],
  results: EvalResult[],
): EvalSummary {
  const perTier: Record<string, { total: number; hits: number }> = {};
  for (let i = 0; i < cards.length; i++) {
    const tier = cards[i]!.condition;
    const t = perTier[tier] ?? { total: 0, hits: 0 };
    t.total += 1;
    if (results[i]!.hit) t.hits += 1;
    perTier[tier] = t;
  }
  const hits = results.filter((r) => r.hit).length;
  const errors = results.filter((r) => r.error).length;
  return {
    task,
    total: cards.length,
    hits,
    hitRate: cards.length ? hits / cards.length : 0,
    p95: p95(results.map((r) => r.ms).filter((m) => m > 0)),
    errors,
    perTier,
    perCard: results,
  };
}

async function runPool<T, R>(
  items: T[],
  worker: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function runOne(): Promise<void> {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await worker(items[i]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runOne()));
  return out;
}

/**
 * Eval image_search on a card set with a candidate exemplar set (leave-one-out:
 * each card is excluded from the exemplar set if present). Hit = any candidate
 * id matches the clue-gold tcgdexCardId for that file.
 */
export async function evalImageSearch(opts: {
  cards: EvalCard[];
  exemplarFiles: string[];
  gold: ImageSearchGold;
  dir: string;
  concurrency?: number;
  baseline?: boolean; // true = no exemplars (single-image)
}): Promise<EvalSummary> {
  const dir = opts.dir;
  const concurrency = opts.concurrency ?? 4;
  // Build the exemplar set once; per-card exclude only matters if the card is in the set.
  const baseExemplars: ImageSearchExemplar[] = opts.baseline
    ? []
    : await buildImageSearchExemplarsFromFiles(opts.exemplarFiles, { dir });
  const exemplarFileSet = new Set(opts.exemplarFiles);

  const results = await runPool(
    opts.cards,
    async (card): Promise<EvalResult> => {
      const imagePath = join(dir, card.file);
      const started = Date.now();
      const exemplars = exemplarFileSet.has(card.file)
        ? baseExemplars.filter((e) => e.file !== card.file)
        : baseExemplars;
      try {
        const result = await runImageSearch(
          { image_ref: imagePath, locale: "zh-CN" },
          { exemplars, search: searchCards },
        );
        const ms = Date.now() - started;
        // runImageSearch throws NO_MATCH when no candidates; clues still attached.
        const candidateIds: string[] = [];
        try {
          candidateIds.push(...(result.candidates ?? []).map((c) => c.id));
        } catch {
          /* NO_MATCH: no candidates */
        }
        const expected = opts.gold.get(card.file) ?? null;
        const hit = expected ? candidateIds.includes(expected) : false;
        return { file: card.file, hit, ms, predicted: candidateIds[0], expected: expected ?? undefined, error: undefined };
      } catch (err) {
        const ms = Date.now() - started;
        const code = err instanceof Error ? err.message : String(err);
        // NO_MATCH is not a hard error — it means no candidates found.
        if (code === "NO_MATCH") {
          const expected = opts.gold.get(card.file) ?? null;
          return { file: card.file, hit: false, ms, expected: expected ?? undefined };
        }
        return { file: card.file, hit: false, ms, error: code };
      }
    },
    concurrency,
  );

  return summarize("image_search", opts.cards, results);
}

/**
 * Eval suggest_condition on a card set with a candidate per-grade exemplar set
 * (leave-one-out). Hit = predicted condition_code equals expected, or is an
 * adjacent tier (neighbor tolerance).
 */
export async function evalSuggestCondition(opts: {
  cards: EvalCard[];
  perGradeFiles: Partial<Record<string, string[]>>;
  dir: string;
  concurrency?: number;
  baseline?: boolean; // true = no exemplars (text rubric only)
}): Promise<EvalSummary> {
  const dir = opts.dir;
  const concurrency = opts.concurrency ?? 4;
  const baseExemplars: GradingExemplar[] = opts.baseline
    ? []
    : await buildGradingExemplarsFromFiles(opts.perGradeFiles, { dir });
  const exemplarFileSet = new Set(
    Object.values(opts.perGradeFiles).flatMap((fs) => fs ?? []),
  );

  const results = await runPool(
    opts.cards,
    async (card): Promise<EvalResult> => {
      const imagePath = join(dir, card.file);
      const started = Date.now();
      const exemplars = exemplarFileSet.has(card.file)
        ? baseExemplars.filter((e) => e.file !== card.file)
        : baseExemplars;
      try {
        const result = await runSuggestCondition(
          { image_ref: imagePath, locale: "zh-CN" },
          { exemplars },
        );
        const ms = Date.now() - started;
        const predicted = result.condition_code;
        const expected = card.condition;
        const neighbors = NEIGHBOR[expected] ?? [];
        const hit = predicted === expected || neighbors.includes(predicted ?? "");
        return { file: card.file, hit, ms, predicted, expected };
      } catch (err) {
        const ms = Date.now() - started;
        return {
          file: card.file,
          hit: false,
          ms,
          expected: card.condition,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
    concurrency,
  );

  return summarize("suggest_condition", opts.cards, results);
}
