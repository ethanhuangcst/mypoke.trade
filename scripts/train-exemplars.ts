/**
 * train:exemplars — the offline background training job (Phase 1 + Phase 2).
 *
 * Phase 1 (image_search): A/B candidate exemplar sets on the 14 `origin=card-search`
 *   gate (gold.json). Pick the best fixed set; write the image_search section.
 *
 * Phase 2 (suggest_condition): eval-improve loop on the 50 held-out gate
 *   (exemplars-split.json). Try candidate per-grade selections, measure the gate
 *   each iteration, stop when ≥ bar and stable across 2 runs. Only adjusts
 *   exemplar SELECTION — never edits prompt files or hard-codes a card.
 *
 * Output: `test-cards/exemplars/selected-exemplars.json` + a delta report at
 * `specs/knowledge/testing/exemplars-training-delta.md`.
 *
 * Prerequisites: Phase 0 (`npm run label:clue-gold`) and Phase 0.5
 * (`npm run split:exemplars`) already done; .env / .env.local with QWEN_API_KEY,
 * QWEN_BASE_URL, QWEN_VL_MODEL, TCGDEX_BASE_URL.
 */
import { loadRepoEnv } from "../apps/agent/src/load-env";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import {
  evalImageSearch,
  evalSuggestCondition,
  readClueGoldMap,
  readManifestCards,
  readSplit,
  type EvalCard,
  type EvalSummary,
} from "./exemplar-eval";

loadRepoEnv();

const TEST_CARDS = resolve(process.cwd(), "test-cards");
const ROOT = join(TEST_CARDS, "exemplars");
const OUT = join(ROOT, "selected-exemplars.json");
const REPORT = resolve(process.cwd(), "specs", "knowledge", "testing", "exemplars-training-delta.md");
const CONCURRENCY = Number.parseInt(process.env.TRAIN_CONCURRENCY ?? "4", 10) || 4;
const MIN_GATE_HIT_RATE = 0.7;
const MAX_GATE_P95_MS = 30_000;
const STABILITY_RUNS = 2;

const GRADES = ["NM", "LP", "MP", "HP", "DMG"] as const;

type GoldJson = { cards: { file: string; acceptableCardIds: string[] }[] };

function readGoldJson(): GoldJson {
  const path = join(TEST_CARDS, "gold.json");
  if (!existsSync(path)) throw new Error("test-cards/gold.json missing");
  return JSON.parse(readFileSync(path, "utf8")) as GoldJson;
}

function gateCards14(): EvalCard[] {
  return readGoldJson().cards.map((c) => ({ file: c.file, condition: "NM" }));
}

function gateGold14(): Map<string, string> {
  return new Map(readGoldJson().cards.map((c) => [c.file, c.acceptableCardIds[0] ?? ""]));
}

function manifestByFile(): Map<string, EvalCard> {
  return new Map(readManifestCards(ROOT).map((c) => [c.file, c]));
}

function gradingCardsByGrade(): Partial<Record<string, string[]>> {
  const manifest = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8")) as {
    cards: { file: string; condition: string; origin?: string }[];
  };
  const out: Partial<Record<string, string[]>> = {};
  for (const grade of GRADES) {
    const files = manifest.cards
      .filter((c) => c.origin === "grading" && c.condition === grade)
      .map((c) => c.file)
      .slice(0, 1);
    if (files.length) out[grade] = files;
  }
  return out;
}

function tuningByGrade(): Partial<Record<string, string[]>> {
  const { tuning } = readSplit(ROOT);
  const byFile = manifestByFile();
  const out: Partial<Record<string, string[]>> = {};
  for (const grade of GRADES) {
    const files = tuning
      .map((f) => byFile.get(f))
      .filter((c): c is EvalCard => c !== undefined && c.condition === grade)
      .map((c) => c!.file);
    if (files.length) out[grade] = files;
  }
  return out;
}

function imageSearchCandidateSets(): { name: string; files: string[] }[] {
  const gold = readClueGoldMap(ROOT);
  const matched = [...gold.entries()].filter(([, id]) => id) as [string, string][];
  if (matched.length === 0) return [];
  const byLang = new Map<string, string[]>();
  for (const [file, id] of matched) {
    const lang = /^[a-z]{2}\./i.test(id) ? id.slice(0, 2) : "en";
    const list = byLang.get(lang) ?? [];
    list.push(file);
    byLang.set(lang, list);
  }
  const ja = byLang.get("ja") ?? [];
  const en = byLang.get("en") ?? [];
  const other = (byLang.get("fr") ?? []).concat(byLang.get("it") ?? []).concat(byLang.get("zh-tw") ?? []);
  const pick = (arr: string[], n: number) => arr.slice(0, n);
  const sets: { name: string; files: string[] }[] = [];
  if (ja.length >= 3) sets.push({ name: "ja3", files: pick(ja, 3) });
  if (ja.length >= 2 && en.length >= 1) sets.push({ name: "ja2-en1", files: [...pick(ja, 2), ...pick(en, 1)] });
  if (ja.length >= 1 && en.length >= 1 && other.length >= 1)
    sets.push({ name: "ja1-en1-other1", files: [...pick(ja, 1), ...pick(en, 1), ...pick(other, 1)] });
  if (ja.length >= 1 && other.length >= 1)
    sets.push({ name: "ja1-other2", files: [...pick(ja, 1), ...pick(other, 2)] });
  return sets;
}

async function phase1(): Promise<{
  files: string[];
  baseline: EvalSummary;
  candidates: { name: string; summary: EvalSummary; files: string[] }[];
}> {
  console.log("\n=== Phase 1: image_search A/B on 14 gate ===");
  const cards = gateCards14();
  const gold = gateGold14();
  console.log("baseline (no exemplars)...");
  const baseline = await evalImageSearch({
    cards, exemplarFiles: [], gold, dir: TEST_CARDS, concurrency: CONCURRENCY, baseline: true,
  });
  console.log(`  baseline: hits=${baseline.hits}/${baseline.total} (${(baseline.hitRate * 100).toFixed(0)}%) p95=${baseline.p95}ms`);

  const candidates: { name: string; summary: EvalSummary; files: string[] }[] = [];
  for (const set of imageSearchCandidateSets()) {
    console.log(`candidate ${set.name} (${set.files.join(",")})...`);
    const summary = await evalImageSearch({
      cards, exemplarFiles: set.files, gold, dir: TEST_CARDS, concurrency: CONCURRENCY,
    });
    console.log(`  ${set.name}: hits=${summary.hits}/${summary.total} (${(summary.hitRate * 100).toFixed(0)}%) p95=${summary.p95}ms`);
    candidates.push({ name: set.name, summary, files: set.files });
  }

  const ranked = [...candidates].sort(
    (a, b) => b.summary.hitRate - a.summary.hitRate || a.summary.p95 - b.summary.p95 || a.summary.errors - b.summary.errors,
  );
  const best = ranked[0];
  if (!best || best.summary.hitRate <= baseline.hitRate) {
    console.log("  no candidate beat baseline; image_search exemplars stay empty (baseline)");
    return { files: [], baseline, candidates };
  }
  console.log(`  winner: ${best.name}`);
  return { files: best.files, baseline, candidates };
}

function conditionCandidateSets(): { name: string; perGrade: Partial<Record<string, string[]>> }[] {
  const grading = gradingCardsByGrade();
  const tuning = tuningByGrade();
  const sets: { name: string; perGrade: Partial<Record<string, string[]>> }[] = [];
  sets.push({ name: "grading-1", perGrade: grading });
  const b: Partial<Record<string, string[]>> = {};
  for (const grade of GRADES) {
    const g = grading[grade] ?? [];
    const t = (tuning[grade] ?? []).slice(0, 1);
    if (g.length || t.length) b[grade] = [...g, ...t];
  }
  sets.push({ name: "grading+tuning-2", perGrade: b });
  const c: Partial<Record<string, string[]>> = {};
  for (const grade of GRADES) {
    const t = (tuning[grade] ?? []).slice(0, 2);
    if (t.length) c[grade] = t;
  }
  sets.push({ name: "tuning-2", perGrade: c });
  return sets;
}

async function phase2(): Promise<{
  perGrade: Partial<Record<string, string[]>>;
  baseline: EvalSummary;
  candidates: { name: string; summary: EvalSummary; perGrade: Partial<Record<string, string[]>> }[];
  stable: boolean;
}> {
  console.log("\n=== Phase 2: suggest_condition eval-improve loop on 50 held-out ===");
  const { heldOut } = readSplit(ROOT);
  const byFile = manifestByFile();
  const cards = heldOut.map((f) => byFile.get(f)).filter((c): c is EvalCard => Boolean(c));
  console.log(`held-out: ${cards.length} cards`);

  console.log("baseline (no exemplars)...");
  const baseline = await evalSuggestCondition({
    cards, perGradeFiles: {}, dir: ROOT, concurrency: CONCURRENCY, baseline: true,
  });
  console.log(`  baseline: hits=${baseline.hits}/${baseline.total} (${(baseline.hitRate * 100).toFixed(0)}%) p95=${baseline.p95}ms`);

  const measured: { name: string; summary: EvalSummary; perGrade: Partial<Record<string, string[]>> }[] = [];
  for (const set of conditionCandidateSets()) {
    console.log(`candidate ${set.name}...`);
    const summary = await evalSuggestCondition({
      cards, perGradeFiles: set.perGrade, dir: ROOT, concurrency: CONCURRENCY,
    });
    console.log(`  ${set.name}: hits=${summary.hits}/${summary.total} (${(summary.hitRate * 100).toFixed(0)}%) p95=${summary.p95}ms`);
    measured.push({ name: set.name, summary, perGrade: set.perGrade });
  }

  const ranked = [...measured].sort(
    (a, b) => b.summary.hitRate - a.summary.hitRate || a.summary.p95 - b.summary.p95 || a.summary.errors - b.summary.errors,
  );
  const best = ranked[0]!;
  console.log(`best candidate: ${best.name} (${(best.summary.hitRate * 100).toFixed(0)}%)`);

  let stable = best.summary.hitRate >= MIN_GATE_HIT_RATE && best.summary.p95 <= MAX_GATE_P95_MS;
  let lastRate = best.summary.hitRate;
  for (let i = 1; i < STABILITY_RUNS && stable; i++) {
    console.log(`stability run ${i + 1}/${STABILITY_RUNS}...`);
    const rerun = await evalSuggestCondition({
      cards, perGradeFiles: best.perGrade, dir: ROOT, concurrency: CONCURRENCY,
    });
    console.log(`  rerun: hits=${rerun.hits}/${rerun.total} (${(rerun.hitRate * 100).toFixed(0)}%)`);
    if (Math.abs(rerun.hitRate - lastRate) * cards.length > 1) stable = false;
    if (rerun.hitRate < MIN_GATE_HIT_RATE || rerun.p95 > MAX_GATE_P95_MS) stable = false;
    lastRate = rerun.hitRate;
  }
  console.log(stable ? "stable: yes (≥ bar, 2 stable runs)" : "not yet stable or below bar");
  return { perGrade: best.perGrade, baseline, candidates: measured, stable };
}

function writeReport(
  img: { baseline: EvalSummary; candidates: { name: string; summary: EvalSummary; files: string[] }[]; files: string[] },
  cond: { baseline: EvalSummary; candidates: { name: string; summary: EvalSummary; perGrade: Partial<Record<string, string[]>> }[]; perGrade: Partial<Record<string, string[]>>; stable: boolean },
): void {
  const row = (s: EvalSummary) => `| ${s.hits}/${s.total} | ${(s.hitRate * 100).toFixed(0)}% | ${s.p95}ms | ${s.errors} |`;
  const imgWinner = img.files.length > 0 ? img.files.join(", ") : "none (baseline)";
  const lines: string[] = [
    "# Exemplars training delta",
    "",
    `Generated by \`npm run train:exemplars\` on ${new Date().toISOString()}.`,
    "",
    "## Phase 1 — image_search (gate: 14 `origin=card-search`)",
    "",
    "| set | hit | hitRate | p95 | errors |",
    "| --- | --- | --- | --- | --- |",
    `| baseline ${row(img.baseline)}`,
    ...img.candidates.map((c) => `| ${c.name} ${row(c.summary)}`),
    "",
    `Winner: \`${imgWinner}\`.`,
    "",
    "## Phase 2 — suggest_condition (gate: 50 held-out, 10/tier)",
    "",
    "| set | hit | hitRate | p95 | errors |",
    "| --- | --- | --- | --- | --- |",
    `| baseline ${row(cond.baseline)}`,
    ...cond.candidates.map((c) => `| ${c.name} ${row(c.summary)}`),
    "",
    `Winner: ${JSON.stringify(cond.perGrade)}. Stable: ${cond.stable ? "yes" : "no"}.`,
    "",
    "## Acceptance",
    "",
    `- image_search gate: ${img.files.length > 0 ? "exemplars selected" : "baseline (no lift)"} (bar hitRate ≥ ${(MIN_GATE_HIT_RATE * 100).toFixed(0)}%, p95 ≤ ${MAX_GATE_P95_MS}ms).`,
    `- suggest_condition gate: ${cond.stable ? "PASS (stable ≥ bar)" : "below bar / not stable — kept behind env flag"} (bar hitRate ≥ ${(MIN_GATE_HIT_RATE * 100).toFixed(0)}%).`,
    "",
  ];
  writeFileSync(REPORT, lines.join("\n") + "\n");
  console.log(`\nwrote ${REPORT}`);
}

async function main(): Promise<void> {
  if (!process.env.QWEN_API_KEY) throw new Error("QWEN_API_KEY missing");
  if (!process.env.TCGDEX_BASE_URL) throw new Error("TCGDEX_BASE_URL missing");
  if (!existsSync(join(ROOT, "exemplars-clue-gold.json")))
    throw new Error("exemplars-clue-gold.json missing. Run `npm run label:clue-gold` first.");
  if (!existsSync(join(ROOT, "exemplars-split.json")))
    throw new Error("exemplars-split.json missing. Run `npm run split:exemplars` first.");

  const img = await phase1();
  const cond = await phase2();

  const config: { version: 1; asOf: string; image_search: { files: string[] }; suggest_condition: { perGrade: Partial<Record<string, string[]>> }; notes?: string } = {
    version: 1,
    asOf: new Date().toISOString().slice(0, 10),
    image_search: { files: img.files },
    suggest_condition: { perGrade: cond.perGrade },
    notes: cond.stable
      ? "Chosen by train:exemplars; suggest_condition gate stable ≥ bar."
      : "Chosen by train:exemplars; suggest_condition gate below bar / not stable — keep behind env flag (default off).",
  };
  writeFileSync(OUT, JSON.stringify(config, null, 2) + "\n");
  console.log(`\nwrote ${OUT}`);
  writeReport(img, cond);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
