import { readFileSync, existsSync } from "fs";
import path from "path";

function loadEnvFile(filename: string) {
  const full = path.resolve(process.cwd(), filename);
  if (!existsSync(full)) return;
  const text = readFileSync(full, "utf8");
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
    // Later files win (Next.js: .env then .env.local).
    process.env[key] = value;
  }
}

// Match Next.js precedence: .env then .env.local (local wins).
loadEnvFile(".env.example");
loadEnvFile(".env");
loadEnvFile(".env.local");
