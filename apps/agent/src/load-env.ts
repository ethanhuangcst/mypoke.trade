import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function applyEnvFile(path: string, override: boolean): void {
  if (!existsSync(path)) return;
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
    if (override || !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

/**
 * Load repo env: `.env` then `.env.local` (local wins).
 * Existing process.env keys are preserved unless overwritten by `.env.local`.
 */
export function loadRepoEnv(): void {
  const root = process.cwd();
  applyEnvFile(resolve(root, ".env"), false);
  applyEnvFile(resolve(root, ".env.local"), true);
}
