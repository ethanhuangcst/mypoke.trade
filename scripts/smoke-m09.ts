/**
 * M09 Condition smoke (opt-in Live): real Agent suggest_condition against the
 * 50 held-out cards (10 per tier) from test-cards/exemplars/exemplars-split.json — the
 * `suggest_condition` generalization gate (tier-spanning). Falls back to the
 * legacy 14 `origin=card-search` cards (condition-gold.json, LP/NM only) when the
 * split is absent.
 *
 * Prerequisites: Agent up (`npm run agent`), QWEN_API_KEY, QWEN_VL_MODEL (or VL-capable chat model),
 * QWEN_BASE_URL, AGENT_SERVICE_TOKEN, and test-cards/exemplars/{manifest,exemplars-split}.json.
 *
 * Pass: full pack hit ≥70% (exact or neighbor tolerance); P95 ≤ 20s.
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

type ConditionCard = {
  file: string;
  smokeCore?: boolean;
  expectedConditionCode: string;
  acceptNeighbor?: boolean;
};

const AGENT = (process.env.AGENT_BASE_URL ?? "http://127.0.0.1:3101").replace(
  /\/$/,
  "",
);
const TOKEN = process.env.AGENT_SERVICE_TOKEN ?? "";
const TEST_CARDS = resolve(process.cwd(), "test-cards");
const EXEMPLARS = resolve(TEST_CARDS, "exemplars");

const DEFAULT_NEIGHBOR: Record<string, string[]> = {
  NM: ["LP"],
  LP: ["NM", "MP"],
  MP: ["LP", "HP"],
  HP: ["MP", "DMG"],
  DMG: ["HP"],
};

function loadHeldOutCards(): ConditionCard[] | null {
  const splitPath = resolve(EXEMPLARS, "exemplars-split.json");
  if (!existsSync(splitPath)) return null;
  const split = JSON.parse(readFileSync(splitPath, "utf8")) as { heldOut: string[] };
  const manifest = JSON.parse(readFileSync(resolve(EXEMPLARS, "manifest.json"), "utf8")) as {
    cards: { file: string; condition: string }[];
  };
  const byFile = new Map(manifest.cards.map((c) => [c.file, c]));
  const cards: ConditionCard[] = [];
  for (const f of split.heldOut) {
    const c = byFile.get(f);
    if (!c) continue;
    cards.push({ file: `exemplars/${f}`, expectedConditionCode: c.condition });
  }
  return cards.length > 0 ? cards : null;
}

function loadLegacyCards(): ConditionCard[] {
  const goldPath = resolve(TEST_CARDS, "condition-gold.json");
  if (!existsSync(goldPath))
    throw new Error("Neither exemplars-split.json nor condition-gold.json found.");
  const gold = JSON.parse(readFileSync(goldPath, "utf8")) as {
    cards: { file: string; smokeCore?: boolean; expectedConditionCode: string | null; acceptNeighbor?: boolean }[];
  };
  return gold.cards
    .filter((c): c is ConditionCard & { expectedConditionCode: string } => Boolean(c.expectedConditionCode))
    .map((c) => ({
      file: c.file,
      smokeCore: c.smokeCore,
      expectedConditionCode: c.expectedConditionCode,
      acceptNeighbor: c.acceptNeighbor,
    }));
}

async function runOne(card: ConditionCard): Promise<{
  hit: boolean;
  ms: number;
  conditionCode?: string;
  rationale?: string;
  error?: string;
}> {
  const imagePath = resolve(TEST_CARDS, card.file);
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
      // Held-out cards are never exemplars, but exclude defensively.
      exclude_exemplar_file: card.file.split("/").pop() ?? card.file,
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
  const expected = card.expectedConditionCode;
  const neighbors = DEFAULT_NEIGHBOR[expected] ?? [];
  const hit = code === expected || neighbors.includes(code ?? "");
  return { hit, ms, conditionCode: code, rationale: body.result.rationale };
}

function p95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)]!;
}

async function main(): Promise<void> {
  if (!TOKEN) throw new Error("AGENT_SERVICE_TOKEN missing");
  if (!process.env.QWEN_API_KEY) throw new Error("QWEN_API_KEY missing");

  const health = await fetch(`${AGENT}/health`);
  if (!health.ok) throw new Error(`agent health failed: ${health.status}`);

  const cards = loadHeldOutCards() ?? loadLegacyCards();
  const source = existsSync(resolve(EXEMPLARS, "exemplars-split.json"))
    ? "50 held-out (exemplars-split.json)"
    : "14 legacy (condition-gold.json)";
  console.log(`smoke:m09 — ${cards.length} cards (${source}), agent=${AGENT}`);

  let hits = 0;
  const latencies: number[] = [];
  const perTier: Record<string, { total: number; hits: number }> = {};

  for (const card of cards) {
    process.stdout.write(`… ${card.file} `);
    const result = await runOne(card);
    latencies.push(result.ms);
    const tier = card.expectedConditionCode;
    const t = perTier[tier] ?? { total: 0, hits: 0 };
    t.total += 1;
    if (result.hit) t.hits += 1;
    perTier[tier] = t;
    if (result.hit) hits += 1;
    const status = result.hit ? "HIT" : "MISS";
    console.log(
      `${status} ${result.ms}ms code=${result.conditionCode ?? "—"} exp=${card.expectedConditionCode} rationale=${(result.rationale ?? result.error ?? "—").slice(0, 80)}`,
    );
  }

  const rate = cards.length ? hits / cards.length : 0;
  const p95Latency = p95(latencies);
  console.log(
    `\nsummary: hits=${hits}/${cards.length} (${(rate * 100).toFixed(0)}%) p95=${p95Latency}ms`,
  );
  for (const tier of Object.keys(perTier).sort()) {
    const t = perTier[tier]!;
    console.log(`  ${tier}: ${t.hits}/${t.total}`);
  }

  if (rate < 0.7) throw new Error(`hit rate ${(rate * 100).toFixed(0)}% < 70%`);
  if (p95Latency > 20000) throw new Error(`P95 ${p95Latency}ms exceeds 20s budget`);
  console.log("smoke:m09 passed");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
