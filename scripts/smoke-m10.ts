/**
 * M10 smoke (opt-in Live): three demo paths on real integrations.
 *   A. prefetch non-blocking — open card detail, then RAG /v1/retrieve reports cacheHit:true within TTL.
 *   B. binder valuation total — register → own → valuate → list binder → valuationTotalUsd present.
 *   C. series / reset / DQ — set meta API + set page + reset request (always 200) + card priceSource.
 *
 * Prerequisites: make up (Postgres + Web + Agent + RAG) with migrated DB,
 * QWEN_API_KEY, RAG_SERVICE_TOKEN, AGENT_SERVICE_TOKEN, and TCGdex reachable.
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

const CARD_ID = "base1-4";

function cookieFrom(res: Response): string {
  const anyHeaders = res.headers as Headers & { getSetCookie?: () => string[] };
  const list = anyHeaders.getSetCookie?.() ?? [];
  if (list.length) {
    return list.map((c) => c.split(";")[0]).join("; ");
  }
  const single = res.headers.get("set-cookie");
  return single ? single.split(";")[0]! : "";
}

async function pathA(): Promise<void> {
  // Card detail must return without waiting on prefetch.
  const started = Date.now();
  const cardRes = await fetch(`${WEB}/api/cards/${CARD_ID}?lang=zh-CN`);
  const cardMs = Date.now() - started;
  if (!cardRes.ok) {
    throw new Error(`A: card detail ${cardRes.status} ${await cardRes.text()}`);
  }
  const card = (await cardRes.json()) as { priceSource?: string };
  if (card.priceSource !== "tcgdex") {
    throw new Error(`A: expected priceSource=tcgdex, got ${card.priceSource}`);
  }
  console.log(`A: card detail ${cardMs}ms (prefetch not blocking)`);

  // Prefetch is fire-and-forget via after(); give the RAG cache a moment to warm.
  await new Promise((r) => setTimeout(r, 1500));

  const retrieve = await fetch(`${RAG}/v1/retrieve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RAG_TOKEN}`,
    },
    body: JSON.stringify({
      tcgdexCardId: CARD_ID,
      conditionCode: "LP",
      purpose: "valuation",
      uiLocale: "zh-CN",
    }),
  });
  if (!retrieve.ok) {
    throw new Error(`A: retrieve ${retrieve.status} ${await retrieve.text()}`);
  }
  const ragBody = (await retrieve.json()) as { cacheHit?: boolean };
  if (!ragBody.cacheHit) {
    throw new Error("A: retrieve did not hit the prefetch cache (cacheHit=false)");
  }
  console.log("A: prefetch cache hit confirmed");
}

async function pathB(): Promise<void> {
  const email = `smoke-m10-${Date.now()}@example.com`;
  const password = "password123";

  const reg = await fetch(`${WEB}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName: "Smoke M10",
      email,
      password,
      experienceLevel: "novice",
    }),
  });
  if (!reg.ok) throw new Error(`B: register ${reg.status} ${await reg.text()}`);
  const cookie = cookieFrom(reg);

  const create = await fetch(`${WEB}/api/me/copies`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      tcgdexCardId: CARD_ID,
      status: "owned",
      conditionCode: "LP",
    }),
  });
  if (create.status !== 201) {
    throw new Error(`B: create copy ${create.status} ${await create.text()}`);
  }
  const created = (await create.json()) as { copy: { id: string } };

  const valuate = await fetch(`${AGENT}/v1/tasks/valuate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${AGENT_TOKEN}`,
    },
    body: JSON.stringify({
      tcgdex_card_id: CARD_ID,
      condition_code: "LP",
      locale: "zh-CN",
    }),
  });
  if (!valuate.ok) {
    throw new Error(`B: valuate ${valuate.status} ${await valuate.text()}`);
  }

  const list = await fetch(`${WEB}/api/me/copies?status=owned`, {
    headers: { Cookie: cookie },
  });
  if (!list.ok) throw new Error(`B: list copies ${list.status}`);
  const body = (await list.json()) as {
    items: Array<{ id: string; valuation?: { amountUsd: number } }>;
    valuationTotalUsd: number;
    valuedCount: number;
    unvaluedCount: number;
  };
  if (!body.items.some((i) => i.id === created.copy.id)) {
    throw new Error("B: created copy missing from binder list");
  }
  if (typeof body.valuationTotalUsd !== "number") {
    throw new Error("B: valuationTotalUsd missing");
  }
  console.log("B: binder valuationTotalUsd =", body.valuationTotalUsd, "valuedCount =", body.valuedCount);
}

async function pathC(): Promise<void> {
  // Series meta API (cross-pool resolution: base1 is an English set id).
  const setMeta = await fetch(`${WEB}/api/sets/base1`);
  if (!setMeta.ok) {
    throw new Error(`C: set meta ${setMeta.status} ${await setMeta.text()}`);
  }
  const meta = (await setMeta.json()) as { id: string; name: string };
  if (meta.id !== "base1" || !meta.name) {
    throw new Error(`C: unexpected set meta ${JSON.stringify(meta)}`);
  }

  // Series overview page renders.
  const setPage = await fetch(`${WEB}/en/sets/base1`, { redirect: "manual" });
  if (!setPage.ok) {
    throw new Error(`C: set page ${setPage.status}`);
  }

  // Password reset request always 200 (no enumeration), even for unknown email.
  const resetReq = await fetch(
    `${WEB}/api/auth/reset-password/request`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: `nope-${Date.now()}@example.com` }),
    },
  );
  if (resetReq.status !== 200) {
    throw new Error(`C: reset request should be 200, got ${resetReq.status}`);
  }
  const resetBody = (await resetReq.json()) as { message_key?: string };
  if (resetBody.message_key !== "auth.resetRequested") {
    throw new Error(`C: reset request message_key ${resetBody.message_key}`);
  }

  console.log("C: set meta + set page + reset request (no enumeration) ok");
}

async function main(): Promise<void> {
  if (!RAG_TOKEN) throw new Error("RAG_SERVICE_TOKEN required");
  if (!AGENT_TOKEN) throw new Error("AGENT_SERVICE_TOKEN required");
  if (!process.env.QWEN_API_KEY) throw new Error("QWEN_API_KEY required");

  const ragHealth = await fetch(`${RAG}/health`);
  if (!ragHealth.ok) throw new Error(`rag health ${ragHealth.status}`);
  const webHealth = await fetch(`${WEB}/zh-CN/catalog`, { redirect: "manual" });
  if (webHealth.status >= 400) throw new Error(`web health ${webHealth.status}`);

  await pathA();
  await pathB();
  await pathC();
  console.log("smoke:m10 passed");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
