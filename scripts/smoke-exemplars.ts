/**
 * smoke:exemplars — leave-one-out eval of the 150 tuning pool (tuning signal,
 * NOT a generalization gate) for both `image_search` and `suggest_condition`.
 *
 * Uses the exemplar set chosen by the background job in `selected-exemplars.json`.
 * If that config is absent, exits and asks to run `npm run train:exemplars` first.
 *
 * Prerequisites: .env / .env.local with QWEN_API_KEY, QWEN_BASE_URL, QWEN_VL_MODEL,
 * TCGDEX_BASE_URL; test-cards/exemplars/{manifest,exemplars-split,exemplars-clue-gold,
 * selected-exemplars}.json present.
 *
 * Pass: full tuning pool hit ≥70% for each task; P95 ≤ 30s.
 */
import { loadRepoEnv } from "../apps/agent/src/load-env";
import {
  evalImageSearch,
  evalSuggestCondition,
  readClueGoldMap,
  readManifestCards,
  readSplit,
} from "./exemplar-eval";
import { resolve, join } from "node:path";
import { existsSync, readFileSync } from "node:fs";

loadRepoEnv();

const ROOT = resolve(process.cwd(), "test-cards", "exemplars");
const MIN_HIT_RATE = 0.7;
const MAX_P95_MS = 30_000;
const CONCURRENCY = Number.parseInt(process.env.SMOKE_EXEMPLARS_CONCURRENCY ?? "4", 10) || 4;

type SelectedConfig = {
  image_search?: { files?: string[] };
  suggest_condition?: { perGrade?: Partial<Record<string, string[]>> };
};

function readSelected(): SelectedConfig | null {
  const path = join(ROOT, "selected-exemplars.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as SelectedConfig;
}

function printSummary(label: string, s: { task: string; total: number; hits: number; hitRate: number; p95: number; errors: number; perTier: Record<string, { total: number; hits: number }> }): void {
  console.log(`\n${label}: ${s.task} — hits=${s.hits}/${s.total} (${(s.hitRate * 100).toFixed(0)}%) p95=${s.p95}ms errors=${s.errors}`);
  for (const tier of Object.keys(s.perTier).sort()) {
    const t = s.perTier[tier]!;
    console.log(`  ${tier}: ${t.hits}/${t.total}`);
  }
}

async function main(): Promise<void> {
  if (!process.env.QWEN_API_KEY) throw new Error("QWEN_API_KEY missing");
  const selected = readSelected();
  if (!selected) {
    throw new Error("test-cards/exemplars/selected-exemplars.json missing. Run `npm run train:exemplars` first.");
  }
  const { tuning } = readSplit(ROOT);
  if (tuning.length === 0) throw new Error("exemplars-split.json missing or empty. Run `npm run split:exemplars` first.");
  const allCards = readManifestCards(ROOT);
  const byFile = new Map(allCards.map((c) => [c.file, c]));
  const tuningCards = tuning.map((f) => byFile.get(f)).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const gold = readClueGoldMap(ROOT);

  console.log(`smoke:exemplars — ${tuningCards.length} tuning cards, leave-one-out, concurrency=${CONCURRENCY}`);

  const imageFiles = selected.image_search?.files ?? [];
  const perGrade = selected.suggest_condition?.perGrade ?? {};

  const imgSummary = await evalImageSearch({
    cards: tuningCards,
    exemplarFiles: imageFiles,
    gold,
    dir: ROOT,
    concurrency: CONCURRENCY,
  });
  printSummary("tuning", imgSummary);

  const condSummary = await evalSuggestCondition({
    cards: tuningCards,
    perGradeFiles: perGrade,
    dir: ROOT,
    concurrency: CONCURRENCY,
  });
  printSummary("tuning", condSummary);

  const pass =
    imgSummary.hitRate >= MIN_HIT_RATE &&
    imgSummary.p95 <= MAX_P95_MS &&
    imgSummary.errors === 0 &&
    condSummary.hitRate >= MIN_HIT_RATE &&
    condSummary.p95 <= MAX_P95_MS &&
    condSummary.errors === 0;

  console.log("\n" + (pass ? "PASS" : "FAIL"));
  if (!pass) {
    console.log(`Criteria: each task hitRate ≥ ${MIN_HIT_RATE}, p95 ≤ ${MAX_P95_MS}ms, no errors`);
  }
  process.exit(pass ? 0 : 1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
