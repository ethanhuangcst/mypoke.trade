/**
 * M11 smoke (opt-in Live):
 *   A. Priced printing → estimate_listing returns LISTING_EXISTS (no AI override)
 *   B. Unpriced printing → BFF estimate-listing returns priceSource=ai
 *   C. RAG retrieve purpose listing_estimate returns expanded corpus chunks
 *
 * Prerequisites: make up (Web + Agent + RAG + Postgres), QWEN_*, tokens, TCGdex.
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

const WEB = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000";
const AGENT = (process.env.AGENT_BASE_URL ?? "http://127.0.0.1:3101").replace(
  /\/$/,
  "",
);
const RAG = (process.env.RAG_BASE_URL ?? "http://127.0.0.1:3102").replace(
  /\/$/,
  "",
);
const AGENT_TOKEN = process.env.AGENT_SERVICE_TOKEN ?? "";
const RAG_TOKEN = process.env.RAG_SERVICE_TOKEN ?? "";

const PRICED_CARD = "base1-4";

async function pathA(): Promise<void> {
  if (!AGENT_TOKEN) throw new Error("A: AGENT_SERVICE_TOKEN missing");
  const res = await fetch(`${AGENT}/v1/tasks/estimate_listing`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${AGENT_TOKEN}`,
    },
    body: JSON.stringify({ tcgdex_card_id: PRICED_CARD, locale: "en" }),
  });
  if (res.status !== 409) {
    throw new Error(
      `A: expected LISTING_EXISTS 409, got ${res.status} ${await res.text()}`,
    );
  }
  const body = (await res.json()) as { error_code?: string };
  if (body.error_code !== "LISTING_EXISTS") {
    throw new Error(`A: expected LISTING_EXISTS, got ${body.error_code}`);
  }
  console.log("A: LISTING_EXISTS on priced printing");
}

async function findUnpricedCardId(): Promise<string> {
  const res = await fetch(`${WEB}/api/catalog?lang=en&page=1`);
  if (!res.ok) {
    throw new Error(`B: catalog ${res.status}`);
  }
  const body = (await res.json()) as {
    items?: Array<{ id: string; priceUsd: number | null }>;
  };
  const hit = body.items?.find((c) => c.priceUsd == null);
  if (!hit) {
    throw new Error("B: no unpriced card on catalog page 1 — cannot demo AI fill");
  }
  return hit.id;
}

async function pathB(): Promise<void> {
  const cardId = await findUnpricedCardId();
  console.log(`B: unpriced candidate ${cardId}`);
  const res = await fetch(`${WEB}/api/agent/estimate-listing`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tcgdexCardId: cardId, locale: "en" }),
  });
  if (res.status === 409) {
    console.log("B: candidate gained a listing mid-flight (LISTING_EXISTS) — skip AI assert");
    return;
  }
  if (!res.ok) {
    throw new Error(`B: estimate-listing ${res.status} ${await res.text()}`);
  }
  const body = (await res.json()) as {
    ok?: boolean;
    priceSource?: string;
    value_usd?: number;
    disclaimer_key?: string;
  };
  if (!body.ok || body.priceSource !== "ai") {
    throw new Error(`B: expected priceSource=ai, got ${JSON.stringify(body)}`);
  }
  if (typeof body.value_usd !== "number" || body.value_usd < 0) {
    throw new Error(`B: invalid value_usd ${body.value_usd}`);
  }
  if (body.disclaimer_key !== "agent.disclaimer.listing_estimate") {
    throw new Error(`B: bad disclaimer_key ${body.disclaimer_key}`);
  }
  console.log(`B: AI listing estimate $${body.value_usd} for ${cardId}`);
}

async function pathC(): Promise<void> {
  if (!RAG_TOKEN) throw new Error("C: RAG_SERVICE_TOKEN missing");
  const res = await fetch(`${RAG}/v1/retrieve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RAG_TOKEN}`,
    },
    body: JSON.stringify({
      tcgdexCardId: PRICED_CARD,
      purpose: "listing_estimate",
      uiLocale: "en",
    }),
  });
  if (!res.ok) {
    throw new Error(`C: retrieve ${res.status} ${await res.text()}`);
  }
  const body = (await res.json()) as {
    chunks?: Array<{ sourceId: string }>;
    corpusVersion?: number;
  };
  if (!body.chunks?.length) {
    throw new Error("C: listing_estimate returned no chunks");
  }
  const ids = body.chunks.map((c) => c.sourceId);
  const hasValuationSemantics = ids.some(
    (id) =>
      id.includes("market") ||
      id.includes("listing") ||
      id.includes("valuation") ||
      id.includes("price"),
  );
  if (!hasValuationSemantics) {
    throw new Error(`C: unexpected source_ids ${ids.join(",")}`);
  }
  console.log(
    `C: listing_estimate chunks=${ids.length} corpusVersion=${body.corpusVersion} ids=${ids.slice(0, 4).join(",")}`,
  );
}

async function main() {
  console.log("[smoke:m11] starting…");
  await pathA();
  await pathB();
  await pathC();
  console.log("[smoke:m11] OK");
}

main().catch((err) => {
  console.error("[smoke:m11] FAIL", err);
  process.exit(1);
});
