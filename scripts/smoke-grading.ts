/**
 * Grading exemplar smoke (opt-in Live): real Agent suggest_condition with
 * few-shot visual exemplars against test-cards/exemplars/ (origin=grading, 10 real
 * graded photos, two per TCGplayer tier NM/LP/MP/HP/DMG).
 *
 * Leave-one-out: each card is graded with exemplars EXCLUDING its own file, so a
 * card is never graded against itself (no training/eval leakage).
 *
 * Prerequisites: Agent up (`npm run agent`), QWEN_API_KEY, QWEN_VL_MODEL,
 * QWEN_BASE_URL, AGENT_SERVICE_TOKEN, and test-cards/exemplars/ present.
 *
 * Pass: full pack hit ≥70% (exact or neighbor tolerance); P95 ≤ 25s.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv(): void {
  for (const name of [".env", ".env.local"] as const) {
    const path = resolve(process.cwd(), name);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
}

loadEnv();

type GradingCard = {
  file: string;
  condition: string;
  tcgraderGrade: number;
  tcgraderQuality: string;
  card: string;
  origin?: string;
};

type GradingManifest = {
  cards: GradingCard[];
};

const AGENT = (process.env.AGENT_BASE_URL ?? "http://127.0.0.1:3101").replace(
  /\/$/,
  "",
);
const TOKEN = process.env.AGENT_SERVICE_TOKEN ?? "";
const ROOT = resolve(process.cwd(), "test-cards", "exemplars");

const NEIGHBOR: Record<string, string[]> = {
  NM: ["LP"],
  LP: ["NM", "MP"],
  MP: ["LP", "HP"],
  HP: ["MP", "DMG"],
  DMG: ["HP"],
};

const MIN_HIT_RATE = 0.7;
// Exemplar injection sends ~6 images per call (5 reference + 1 user), heavier
// than single-image suggest; allow up to 30s p95. With 10 samples p95 ≈ max,
// so this also absorbs transient model/network spikes.
const MAX_P95_MS = 30_000;

async function runOne(card: GradingCard): Promise<{
  hit: boolean;
  ms: number;
  conditionCode?: string;
  rationale?: string;
  error?: string;
}> {
  const imagePath = resolve(ROOT, card.file);
  if (!existsSync(imagePath)) {
    return { hit: false, ms: 0, error: "missing file" };
  }
  const started = Date.now();
  const res = await fetch(`${AGENT}/v1/tasks/suggest_condition`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify({
      image_ref: imagePath,
      locale: "zh-CN",
      exclude_exemplar_file: card.file,
    }),
  });
  const ms = Date.now() - started;
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean;
    result?: { condition_code?: string; rationale?: string };
    error_code?: string;
    message_key?: string;
  } | null;

  if (!res.ok || !body?.ok || !body.result) {
    return { hit: false, ms, error: body?.error_code ?? `HTTP ${res.status}` };
  }

  const code = body.result.condition_code;
  const expected = card.condition;
  const neighbors = NEIGHBOR[expected] ?? [];
  const hit = code === expected || neighbors.includes(code ?? "");
  return { hit, ms, conditionCode: code, rationale: body.result.rationale };
}

function p95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.ceil(0.95 * sorted.length) - 1,
  );
  return sorted[idx]!;
}

async function main(): Promise<void> {
  const manifestPath = resolve(ROOT, "manifest.json");
  if (!existsSync(manifestPath)) {
    console.error(`Missing ${manifestPath}. Run from repo root with test-cards/exemplars/ present.`);
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as GradingManifest;
  const cards = manifest.cards.filter(
    (c) => c.origin === "grading" || c.origin === undefined,
  );

  console.log(`smoke:grading — ${cards.length} cards, leave-one-out, agent=${AGENT}`);
  const results: Awaited<ReturnType<typeof runOne>>[] = [];
  for (const card of cards) {
    process.stdout.write(`  ${card.file.padEnd(10)} (${card.condition}) ... `);
    const r = await runOne(card);
    results.push(r);
    const tag = r.error
      ? `ERR ${r.error}`
      : `${r.conditionCode}${r.hit ? " ✓" : " ✗"}`;
    console.log(`${tag}  ${r.ms}ms`);
  }

  const hits = results.filter((r) => r.hit).length;
  const errors = results.filter((r) => r.error).length;
  const latencies = results.map((r) => r.ms).filter((m) => m > 0);
  const hitRate = hits / cards.length;
  const p95Latency = p95(latencies);

  console.log("");
  console.log(`hit: ${hits}/${cards.length} (${(hitRate * 100).toFixed(0)}%)`);
  console.log(`errors: ${errors}`);
  console.log(`p95: ${p95Latency}ms`);
  console.log("");
  const pass = hitRate >= MIN_HIT_RATE && p95Latency <= MAX_P95_MS && errors === 0;
  console.log(pass ? "PASS" : "FAIL");
  if (!pass) {
    console.log(
      `Criteria: hitRate ≥ ${MIN_HIT_RATE}, p95 ≤ ${MAX_P95_MS}ms, no errors`,
    );
  }
  process.exit(pass ? 0 : 1);
}

void main();
