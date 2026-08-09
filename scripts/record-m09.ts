/**
 * M09 record run: call real Agent suggest_condition on all 14 test-cards and print
 * condition_code + rationale. Used to gather evidence for the product owner to set
 * condition-gold.json labels. Not a pass/fail gate.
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

const AGENT = (process.env.AGENT_BASE_URL ?? "http://127.0.0.1:3101").replace(/\/$/, "");
const TOKEN = process.env.AGENT_SERVICE_TOKEN ?? "";
const ROOT = resolve(process.cwd(), "test-cards");

const FILES = Array.from({ length: 14 }, (_, i) => `IMG_${4420 + i}.JPG`);

async function main() {
  if (!TOKEN) throw new Error("AGENT_SERVICE_TOKEN missing");
  const health = await fetch(`${AGENT}/health`);
  if (!health.ok) throw new Error(`agent health failed: ${health.status}`);

  const rows: { file: string; code?: string; rationale?: string; error?: string; ms: number }[] = [];
  for (const file of FILES) {
    const imagePath = resolve(ROOT, file);
    if (!existsSync(imagePath)) {
      rows.push({ file, error: "missing", ms: 0 });
      continue;
    }
    const started = Date.now();
    try {
      const res = await fetch(`${AGENT}/v1/tasks/suggest_condition`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ image_ref: imagePath, locale: "zh-CN" }),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        result?: { condition_code?: string; rationale?: string };
        error_code?: string;
      } | null;
      const ms = Date.now() - started;
      if (!res.ok || !body?.ok || !body.result) {
        rows.push({ file, error: body?.error_code ?? `HTTP ${res.status}`, ms });
      } else {
        rows.push({
          file,
          code: body.result.condition_code,
          rationale: body.result.rationale,
          ms,
        });
      }
    } catch (err) {
      rows.push({ file, error: err instanceof Error ? err.message : "throw", ms: Date.now() - started });
    }
    console.log(`${file} -> ${rows[rows.length - 1]!.code ?? "ERR:" + (rows[rows.length - 1]!.error ?? "")} (${rows[rows.length - 1]!.ms}ms) ${rows[rows.length - 1]!.rationale ?? ""}`);
  }

  console.log("\n=== JSONL ===");
  for (const r of rows) console.log(JSON.stringify(r));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
