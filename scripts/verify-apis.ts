/**
 * Smoke-check configured third-party APIs and PostgreSQL.
 * Loads `.env.local` then reports pass/fail per service.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import OpenAI from "openai";
import { Resend } from "resend";
import pg from "pg";

type CheckResult = {
  name: string;
  ok: boolean;
  detail: string;
  ms: number;
};

function loadEnvLocal(): void {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) {
    throw new Error(".env.local not found");
  }
  const text = readFileSync(path, "utf8");
  for (const line of text.split("\n")) {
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
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing env: ${key}`);
  }
  return value;
}

async function timed(
  name: string,
  fn: () => Promise<string>,
): Promise<CheckResult> {
  const started = Date.now();
  try {
    const detail = await fn();
    return { name, ok: true, detail, ms: Date.now() - started };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { name, ok: false, detail: message, ms: Date.now() - started };
  }
}

async function checkPostgres(): Promise<string> {
  const url = requireEnv("DATABASE_URL");
  const client = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  try {
    const result = await client.query<{
      version: string;
      db: string;
      usr: string;
    }>("SELECT version() AS version, current_database() AS db, current_user AS usr");
    const row = result.rows[0];
    return `${row.db} as ${row.usr}; ${row.version.split(" ").slice(0, 2).join(" ")}`;
  } finally {
    await client.end();
  }
}

async function checkTcgdex(): Promise<string> {
  const base = requireEnv("TCGDEX_BASE_URL").replace(/\/$/, "");
  const url = `${base}/en/cards?pagination:page=1&pagination:itemsPerPage=1`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  const data: unknown = await res.json();
  if (!Array.isArray(data) || data.length < 1) {
    throw new Error("Empty card list");
  }
  const first = data[0] as { id?: string; name?: string };
  return `cards endpoint ok; sample=${first.id ?? "?"} (${first.name ?? "?"})`;
}

async function checkQwenChat(): Promise<string> {
  const client = new OpenAI({
    apiKey: requireEnv("QWEN_API_KEY"),
    baseURL: requireEnv("QWEN_BASE_URL"),
    defaultHeaders: process.env.QWEN_WORKSPACE
      ? { "X-DashScope-WorkSpace": process.env.QWEN_WORKSPACE }
      : undefined,
  });
  const model = requireEnv("QWEN_CHAT_MODEL");
  const completion = await client.chat.completions.create({
    model,
    messages: [
      {
        role: "user",
        content: 'Reply with exactly: {"ok":true}',
      },
    ],
    max_completion_tokens: 32,
  });
  const text = completion.choices[0]?.message?.content?.trim() ?? "";
  if (!text) {
    throw new Error("Empty chat completion");
  }
  return `model=${model}; reply=${text.slice(0, 80)}`;
}

async function checkQwenImageEndpoint(): Promise<string> {
  // Auth + endpoint reachability without generating a full image (slow/costly).
  const base = requireEnv("QWEN_NATIVE_BASE_URL").replace(/\/$/, "");
  const url = `${base}/services/aigc/multimodal-generation/generation`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireEnv("QWEN_API_KEY")}`,
      "Content-Type": "application/json",
      ...(process.env.QWEN_WORKSPACE
        ? { "X-DashScope-WorkSpace": process.env.QWEN_WORKSPACE }
        : {}),
    },
    body: JSON.stringify({
      model: requireEnv("QWEN_IMAGE_MODEL"),
      input: {
        messages: [
          {
            role: "user",
            content: [{ text: "ping" }],
          },
        ],
      },
      parameters: {
        n: 1,
      },
    }),
    signal: AbortSignal.timeout(25_000),
  });

  const bodyText = await res.text();
  // 200 = usable; 4xx with structured DashScope error still proves auth/host routing.
  if (res.status === 401 || res.status === 403) {
    throw new Error(`Auth failed HTTP ${res.status}: ${bodyText.slice(0, 200)}`);
  }
  if (res.status >= 500) {
    throw new Error(`Server error HTTP ${res.status}: ${bodyText.slice(0, 200)}`);
  }
  return `HTTP ${res.status}; model=${process.env.QWEN_IMAGE_MODEL}; body=${bodyText.slice(0, 120)}`;
}

async function checkResend(): Promise<string> {
  const apiKey = requireEnv("RESEND_API_KEY");
  const base = (process.env.RESEND_BASE_URL ?? "https://api.resend.com").replace(
    /\/$/,
    "",
  );
  // Lightweight auth check — list domains (no email send).
  const res = await fetch(`${base}/domains`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  // Ensure SDK also constructs.
  void new Resend(apiKey);
  let domainCount = "?";
  try {
    const json = JSON.parse(text) as { data?: unknown[] };
    domainCount = String(json.data?.length ?? 0);
  } catch {
    // ignore parse detail
  }
  return `API key accepted; domains=${domainCount}`;
}

async function main(): Promise<void> {
  loadEnvLocal();

  const results = await Promise.all([
    timed("PostgreSQL", checkPostgres),
    timed("TCGdex", checkTcgdex),
    timed("Qwen chat", checkQwenChat),
    timed("Qwen image endpoint", checkQwenImageEndpoint),
    timed("Resend", checkResend),
  ]);

  console.log("\nAPI verification\n");
  for (const r of results) {
    const mark = r.ok ? "PASS" : "FAIL";
    console.log(`[${mark}] ${r.name} (${r.ms}ms)`);
    console.log(`       ${r.detail}\n`);
  }

  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0) {
    console.error(`${failed.length} check(s) failed.`);
    process.exit(1);
  }
  console.log("All checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
