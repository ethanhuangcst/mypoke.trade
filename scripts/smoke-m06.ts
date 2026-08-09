/**
 * M06 smoke: RAG retrieve + Agent valuate (real DashScope + TCGdex + pgvector).
 * Prerequisites: make db-rag-up && npm run rag:index && make up (or rag+agent+web).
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

async function main() {
  if (!AGENT_TOKEN || !RAG_TOKEN) {
    throw new Error("AGENT_SERVICE_TOKEN and RAG_SERVICE_TOKEN required");
  }
  if (!process.env.QWEN_API_KEY) {
    throw new Error("QWEN_API_KEY required");
  }

  const ragHealth = await fetch(`${RAG}/health`);
  if (!ragHealth.ok) throw new Error(`rag health ${ragHealth.status}`);

  const retrieve = await fetch(`${RAG}/v1/retrieve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RAG_TOKEN}`,
    },
    body: JSON.stringify({
      tcgdexCardId: "base1-4",
      conditionCode: "LP",
      purpose: "valuation",
      uiLocale: "zh-CN",
    }),
  });
  if (!retrieve.ok) {
    throw new Error(`retrieve failed: ${retrieve.status} ${await retrieve.text()}`);
  }
  const ragBody = (await retrieve.json()) as {
    chunks: Array<{ sourceId: string }>;
  };
  if (!ragBody.chunks?.length) {
    throw new Error("retrieve returned empty chunks — run npm run rag:index");
  }
  console.log(
    "rag retrieve ok:",
    ragBody.chunks.map((c) => c.sourceId).join(", "),
  );

  const valuate = await fetch(`${AGENT}/v1/tasks/valuate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${AGENT_TOKEN}`,
    },
    body: JSON.stringify({
      tcgdex_card_id: "base1-4",
      condition_code: "LP",
      locale: "zh-CN",
    }),
  });
  if (!valuate.ok) {
    throw new Error(`valuate failed: ${valuate.status} ${await valuate.text()}`);
  }
  const agentBody = (await valuate.json()) as {
    ok: boolean;
    result?: { value_usd: number; disclaimer_key: string; summary?: string };
  };
  if (!agentBody.ok || typeof agentBody.result?.value_usd !== "number") {
    throw new Error(`unexpected valuate payload: ${JSON.stringify(agentBody)}`);
  }
  if (agentBody.result.disclaimer_key !== "agent.disclaimer.valuation") {
    throw new Error("missing disclaimer_key");
  }
  const summary = agentBody.result.summary ?? "";
  const letters = summary.replace(/[^a-zA-Z\u4e00-\u9fff\u3040-\u30ff]/g, "");
  const latin = (letters.match(/[a-zA-Z]/g) ?? []).length;
  if (!letters.length || latin / letters.length > 0.55) {
    throw new Error(
      `valuate summary not localized for zh-CN: ${JSON.stringify(summary)}`,
    );
  }
  console.log("agent valuate ok: USD", agentBody.result.value_usd, "| summary localized");

  // Optional: BFF requires session — skip if no smoke login; health of web is enough
  const web = await fetch(`${WEB}/zh-CN/catalog`);
  if (!web.ok) throw new Error(`web catalog ${web.status}`);
  console.log("smoke:m06 passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
