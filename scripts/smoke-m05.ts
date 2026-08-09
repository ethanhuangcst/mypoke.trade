/**
 * M05 smoke: agent health + real DashScope translate via agent HTTP,
 * then Web BFF /api/agent/translate.
 * Prerequisites: `make up` (Web + Agent), QWEN_* + AGENT_SERVICE_TOKEN in env.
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
const TOKEN = process.env.AGENT_SERVICE_TOKEN ?? "";

async function main() {
  if (!TOKEN) {
    throw new Error("AGENT_SERVICE_TOKEN missing — set in .env.local");
  }
  if (!process.env.QWEN_API_KEY) {
    throw new Error("QWEN_API_KEY missing — required for closed-loop smoke");
  }

  const health = await fetch(`${AGENT}/health`);
  if (!health.ok) {
    throw new Error(`agent health failed: ${health.status}`);
  }

  const unauthorized = await fetch(`${AGENT}/v1/tasks/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: { name: "Charizard" },
      target_locale: "zh-CN",
    }),
  });
  if (unauthorized.status !== 401) {
    throw new Error(`expected 401 without token, got ${unauthorized.status}`);
  }

  const direct = await fetch(`${AGENT}/v1/tasks/translate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify({
      fields: {
        name: "Charizard",
        description: "Spits fire that is hot enough to melt boulders.",
        setName: "Base Set",
      },
      source_locale: "en",
      target_locale: "zh-CN",
    }),
  });
  if (!direct.ok) {
    throw new Error(
      `agent translate failed: ${direct.status} ${await direct.text()}`,
    );
  }
  const agentBody = (await direct.json()) as {
    ok: boolean;
    result?: { fields?: Record<string, string> };
  };
  if (!agentBody.ok || !agentBody.result?.fields?.name) {
    throw new Error(`unexpected agent payload: ${JSON.stringify(agentBody)}`);
  }
  const agentName = agentBody.result.fields.name;
  if (!/[\u4e00-\u9fff]/.test(agentName)) {
    throw new Error(`agent name not Chinese: ${agentName}`);
  }
  console.log("agent translate ok:", agentName);

  const bff = await fetch(`${WEB}/api/agent/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cardId: "smoke-m05",
      fields: {
        name: "Charizard",
        description: "Spits fire that is hot enough to melt boulders.",
      },
      source_locale: "en",
      target_locale: "zh-CN",
    }),
  });
  if (!bff.ok) {
    throw new Error(`BFF translate failed: ${bff.status} ${await bff.text()}`);
  }
  const bffBody = (await bff.json()) as {
    ok: boolean;
    fields?: Record<string, string>;
  };
  if (!bffBody.ok || !bffBody.fields?.name) {
    throw new Error(`unexpected BFF payload: ${JSON.stringify(bffBody)}`);
  }
  if (!/[\u4e00-\u9fff]/.test(bffBody.fields.name)) {
    throw new Error(`BFF name not Chinese: ${bffBody.fields.name}`);
  }
  if (bffBody.fields.name.includes("/")) {
    throw new Error(
      `BFF name must be pure translation, not slash-composed: ${bffBody.fields.name}`,
    );
  }
  console.log("BFF translate ok:", bffBody.fields.name);
  console.log("smoke:m05 passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
