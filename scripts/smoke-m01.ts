/**
 * Live closed-loop smoke for M01: real TCGdex via BFF-shaped client helpers.
 * Usage: npx tsx scripts/smoke-m01.ts
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { getCard, listCards, searchCards } from "../src/lib/tcgdex/client";

function loadEnvLocal(): void {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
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
    if (!(key in process.env)) process.env[key] = value;
  }
}

async function main() {
  loadEnvLocal();
  if (!process.env.TCGDEX_BASE_URL) {
    throw new Error("TCGDEX_BASE_URL required");
  }
  const list = await listCards({ page: 1, pageSize: 5 });
  if (list.items.length < 1) throw new Error("catalog empty");
  console.log(`catalog ok: ${list.items.length} items, first=${list.items[0].id}`);

  const search = await searchCards("Charizard", { page: 1, pageSize: 5 });
  if (search.items.length < 1) throw new Error("search empty");
  console.log(`search ok: ${search.items.length} hits`);

  const card = await getCard("base1-4");
  if (card.name !== "Charizard") throw new Error("detail name mismatch");
  console.log(
    `detail ok: ${card.id} priceUsd=${card.priceUsd ?? "n/a"} updated=${card.priceUpdatedAt ?? "n/a"}`,
  );
  console.log("M01 live smoke passed (real TCGdex)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
