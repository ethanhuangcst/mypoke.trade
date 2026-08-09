/**
 * M08 Vision smoke (opt-in Live): real Agent image_search against test-cards/ + gold.json.
 * Prerequisites: Agent up (`npm run agent`), QWEN_API_KEY, QWEN_VL_MODEL (or VL-capable chat model),
 * QWEN_BASE_URL, AGENT_SERVICE_TOKEN, TCGDEX_BASE_URL.
 *
 * Pass: smokeCore cards 100% candidate hit; full pack ≥70% hit.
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

type GoldCard = {
  file: string;
  smokeCore?: boolean;
  printLanguage: string;
  expectedName: string;
  expectedLocalId: string;
  acceptableCardIds: string[];
};

type GoldFile = {
  cards: GoldCard[];
  passCriteria?: {
    fullPackMinHitRate?: number;
    smokeCoreMustAllHit?: boolean;
  };
};

const AGENT = (process.env.AGENT_BASE_URL ?? "http://127.0.0.1:3101").replace(
  /\/$/,
  "",
);
const TOKEN = process.env.AGENT_SERVICE_TOKEN ?? "";
const ROOT = resolve(process.cwd(), "test-cards");

async function runOne(card: GoldCard): Promise<{
  hit: boolean;
  ms: number;
  candidateIds: string[];
  cluesName?: string;
  error?: string;
}> {
  const imagePath = resolve(ROOT, card.file);
  if (!existsSync(imagePath)) {
    return { hit: false, ms: 0, candidateIds: [], error: "missing file" };
  }
  const started = Date.now();
  const res = await fetch(`${AGENT}/v1/tasks/image_search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify({ image_ref: imagePath, locale: "zh-CN" }),
  });
  const ms = Date.now() - started;
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean;
    result?: {
      candidates?: { id: string }[];
      clues?: { name?: string; localId?: string };
    };
    error_code?: string;
    message_key?: string;
  } | null;

  if (!res.ok || !body?.ok || !body.result) {
    return {
      hit: false,
      ms,
      candidateIds: [],
      error: body?.error_code ?? `HTTP ${res.status}`,
    };
  }

  const candidateIds = (body.result.candidates ?? []).map((c) => c.id);
  const acceptable = new Set(card.acceptableCardIds);
  const hit = candidateIds.some((id) => acceptable.has(id));
  return {
    hit,
    ms,
    candidateIds,
    cluesName: body.result.clues?.name,
  };
}

async function main() {
  if (!TOKEN) throw new Error("AGENT_SERVICE_TOKEN missing");
  if (!process.env.QWEN_API_KEY) throw new Error("QWEN_API_KEY missing");
  if (!process.env.TCGDEX_BASE_URL) throw new Error("TCGDEX_BASE_URL missing");

  const health = await fetch(`${AGENT}/health`);
  if (!health.ok) throw new Error(`agent health failed: ${health.status}`);

  const goldPath = resolve(ROOT, "gold.json");
  if (!existsSync(goldPath)) throw new Error("test-cards/gold.json missing");
  const gold = JSON.parse(readFileSync(goldPath, "utf8")) as GoldFile;
  const minRate = gold.passCriteria?.fullPackMinHitRate ?? 0.7;

  let hits = 0;
  let coreHits = 0;
  let coreTotal = 0;
  const latencies: number[] = [];

  for (const card of gold.cards) {
    process.stdout.write(`… ${card.file} `);
    const result = await runOne(card);
    latencies.push(result.ms);
    if (card.smokeCore) {
      coreTotal += 1;
      if (result.hit) coreHits += 1;
    }
    if (result.hit) hits += 1;
    const status = result.hit ? "HIT" : "MISS";
    console.log(
      `${status} ${result.ms}ms clues=${result.cluesName ?? "—"} ids=${result.candidateIds.slice(0, 4).join(",") || result.error || "—"}`,
    );
  }

  const rate = gold.cards.length ? hits / gold.cards.length : 0;
  const sorted = [...latencies].sort((a, b) => a - b);
  const p95 =
    sorted.length === 0
      ? 0
      : sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)]!;

  console.log(
    `\nsummary: hits=${hits}/${gold.cards.length} (${(rate * 100).toFixed(0)}%) core=${coreHits}/${coreTotal} p95=${p95}ms`,
  );

  if (coreTotal > 0 && coreHits < coreTotal) {
    throw new Error(`smokeCore incomplete: ${coreHits}/${coreTotal}`);
  }
  if (rate < minRate) {
    throw new Error(
      `full pack hit rate ${(rate * 100).toFixed(0)}% < ${(minRate * 100).toFixed(0)}%`,
    );
  }

  console.log("smoke:m08 passed");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
