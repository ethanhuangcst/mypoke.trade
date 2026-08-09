/**
 * Phase 0.5 — stratified split of the 200 `origin=exemplars` cards into a
 * ~150 tuning pool (exemplar candidates) and a ~50 held-out set (10 per tier,
 * the `suggest_condition` generalization gate; never exemplars).
 *
 * Deterministic (seed-fixed) so the split is reproducible and reviewable.
 * Writes `test-cards/exemplars/exemplars-split.json`. No VL calls.
 *
 * Run from repo root: `npm run split:exemplars`.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { buildSplit, type SplitFile } from "./split-helpers";

const ROOT = resolve(process.cwd(), "test-cards", "exemplars");
const OUT = join(ROOT, "exemplars-split.json");
const SEED = Number.parseInt(process.env.SPLIT_SEED ?? "20260810", 10) || 20260810;
const HELD_OUT_PER_TIER = Number.parseInt(process.env.HELD_OUT_PER_TIER ?? "10", 10) || 10;

type ManifestCard = {
  file: string;
  condition: string;
  origin?: string;
};

function readManifest(): ManifestCard[] {
  const path = join(ROOT, "manifest.json");
  if (!existsSync(path)) throw new Error(`Missing ${path}`);
  const m = JSON.parse(readFileSync(path, "utf8")) as { cards: ManifestCard[] };
  return m.cards.filter((c) => c.origin === "exemplars");
}

function main(): void {
  const cards = readManifest();
  const split: SplitFile = buildSplit(cards, SEED, HELD_OUT_PER_TIER);
  writeFileSync(OUT, JSON.stringify(split, null, 2) + "\n");

  console.log(`split:exemplars — ${cards.length} exemplars, seed=${SEED}`);
  for (const tier of Object.keys(split.perTier).sort()) {
    const t = split.perTier[tier];
    console.log(`  ${tier}: tuning=${t.tuning.length} heldOut=${t.heldOut.length}`);
  }
  console.log(`total: tuning=${split.tuning.length} heldOut=${split.heldOut.length}`);
  console.log(`wrote ${OUT}`);
}

main();
