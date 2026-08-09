/**
 * Phase 0 — auto-label clue gold for the 200 `origin=exemplars` cards.
 *
 * For each card: run VL OCR (`readCardFromImage`) → `searchCards` → pick the best
 * TCGdex match by name+localId+setId → write `test-cards/exemplars/exemplars-clue-gold.json`.
 *
 * Fully automated (no hand verification, per training plan). Idempotent: cards that
 * already have a non-null `tcgdexCardId` in the gold file are skipped; null-match
 * cards are retried on the next run.
 *
 * Prerequisites: .env / .env.local with QWEN_API_KEY, QWEN_BASE_URL, QWEN_VL_MODEL,
 * TCGDEX_BASE_URL. Run from repo root: `npm run label:clue-gold`.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { loadRepoEnv } from "../apps/agent/src/load-env";
import { readCardFromImage } from "../apps/agent/src/vision";
import { inferPrintLanguage } from "../apps/agent/src/vision";
import { searchCards } from "../src/lib/tcgdex/client";
import type { PrintLangFilter } from "../src/lib/tcgdex/langs";

loadRepoEnv();

const ROOT = resolve(process.cwd(), "test-cards", "exemplars");
const OUT = join(ROOT, "exemplars-clue-gold.json");
const CONCURRENCY = Number.parseInt(process.env.LABEL_CONCURRENCY ?? "4", 10) || 4;

type ManifestCard = {
  file: string;
  condition: string;
  origin?: string;
  card?: string;
};

type GoldEntry = {
  file: string;
  tcgdexCardId: string | null;
  name: string | null;
  localId: string | null;
  setHint: string | null;
  printLanguage: string | null;
  confidence: number;
  verified: false;
  ocrName: string | null;
  ocrLocalId: string | null;
};

type GoldFile = { version: 1; entries: GoldEntry[] };

function readManifest(): ManifestCard[] {
  const path = join(ROOT, "manifest.json");
  if (!existsSync(path)) throw new Error(`Missing ${path}`);
  const m = JSON.parse(readFileSync(path, "utf8")) as { cards: ManifestCard[] };
  return m.cards.filter((c) => c.origin === "exemplars");
}

function readExisting(): Map<string, GoldEntry> {
  if (!existsSync(OUT)) return new Map();
  try {
    const g = JSON.parse(readFileSync(OUT, "utf8")) as GoldFile;
    return new Map(g.entries.map((e) => [e.file, e]));
  } catch {
    return new Map();
  }
}

function normalizeLocalId(raw?: string): string | undefined {
  if (!raw?.trim()) return undefined;
  const beforeSlash = raw.trim().split(/[\/／]/)[0]?.trim();
  return beforeSlash || undefined;
}

async function labelOne(
  card: ManifestCard,
): Promise<GoldEntry> {
  const imagePath = join(ROOT, card.file);
  let clues;
  try {
    clues = await readCardFromImage(imagePath, { locale: "zh-CN" });
  } catch (err) {
    console.warn(`  ${card.file}: OCR failed (${err instanceof Error ? err.message : err})`);
    return {
      file: card.file,
      tcgdexCardId: null,
      name: null,
      localId: null,
      setHint: null,
      printLanguage: null,
      confidence: 0,
      verified: false,
      ocrName: null,
      ocrLocalId: null,
    };
  }

  const ocrName = clues.name?.trim() || null;
  const ocrLocalId = clues.localId?.trim() || null;
  const localId = normalizeLocalId(clues.localId);
  const query = clues.name?.trim() || localId || "";
  const printLang = inferPrintLanguage(clues) as PrintLangFilter;

  if (!query) {
    return {
      file: card.file,
      tcgdexCardId: null,
      name: null,
      localId: null,
      setHint: null,
      printLanguage: printLang,
      confidence: clues.confidence ?? 0,
      verified: false,
      ocrName: ocrName,
      ocrLocalId: ocrLocalId,
    };
  }

  let result;
  try {
    result = await searchCards(query, { printLang, page: 1, pageSize: 24 });
    if (result.items.length === 0 && printLang !== "all") {
      result = await searchCards(query, { printLang: "all", page: 1, pageSize: 24 });
    }
  } catch (err) {
    console.warn(`  ${card.file}: search failed (${err instanceof Error ? err.message : err})`);
    return {
      file: card.file,
      tcgdexCardId: null,
      name: ocrName,
      localId: ocrLocalId,
      setHint: clues.setHint ?? null,
      printLanguage: printLang,
      confidence: clues.confidence ?? 0,
      verified: false,
      ocrName: ocrName,
      ocrLocalId: ocrLocalId,
    };
  }

  // Score: exact localId > name exact > name includes > setId match.
  let best: (typeof result.items)[number] | null = null;
  let bestScore = -1;
  for (const item of result.items) {
    let s = 0;
    if (localId && item.localId === localId) s += 0.5;
    if (ocrName && item.name.toLowerCase() === ocrName.toLowerCase()) s += 0.3;
    else if (ocrName && item.name.toLowerCase().includes(ocrName.toLowerCase())) s += 0.15;
    if (clues.setHint && item.setId && item.setId.toLowerCase() === clues.setHint.toLowerCase()) s += 0.2;
    if (s > bestScore) {
      bestScore = s;
      best = item;
    }
  }

  if (!best || bestScore < 0) {
    return {
      file: card.file,
      tcgdexCardId: null,
      name: ocrName,
      localId: ocrLocalId,
      setHint: clues.setHint ?? null,
      printLanguage: printLang,
      confidence: clues.confidence ?? 0,
      verified: false,
      ocrName: ocrName,
      ocrLocalId: ocrLocalId,
    };
  }

  return {
    file: card.file,
    tcgdexCardId: best.id,
    name: best.name,
    localId: best.localId ?? null,
    setHint: best.setId ?? null,
    printLanguage: printLang,
    confidence: clues.confidence ?? 1,
    verified: false,
    ocrName: ocrName,
    ocrLocalId: ocrLocalId,
  };
}

async function runPool<T, R>(
  items: T[],
  worker: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function runOne(): Promise<void> {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await worker(items[i]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runOne()));
  return out;
}

async function main(): Promise<void> {
  if (!process.env.QWEN_API_KEY) throw new Error("QWEN_API_KEY missing");
  if (!process.env.TCGDEX_BASE_URL) throw new Error("TCGDEX_BASE_URL missing");

  const cards = readManifest();
  const existing = readExisting();
  const limit = Number.parseInt(process.env.LABEL_LIMIT ?? "", 10);
  const todo = cards.filter((c) => {
    const e = existing.get(c.file);
    return !e || e.tcgdexCardId === null;
  });
  const limited = limit > 0 ? todo.slice(0, limit) : todo;
  console.log(`label:clue-gold — ${cards.length} exemplars, ${existing.size} labeled, ${todo.length} to process${limit > 0 ? ` (LIMIT=${limit}, processing ${limited.length})` : ""}`);

  if (limited.length === 0) {
    console.log("nothing to do; all cards have a tcgdexCardId");
    return;
  }

  let done = 0;
  await runPool(limited, async (card) => {
    const entry = await labelOne(card);
    existing.set(card.file, entry);
    done += 1;
    console.log(`  [${done}/${limited.length}] ${card.file} -> ${entry.tcgdexCardId ?? "NO_MATCH"}`);
    return entry;
  }, CONCURRENCY);

  const entries = cards
    .map((c) => existing.get(c.file))
    .filter((e): e is GoldEntry => Boolean(e));
  const gold: GoldFile = { version: 1, entries };
  writeFileSync(OUT, JSON.stringify(gold, null, 2) + "\n");

  const matched = entries.filter((e) => e.tcgdexCardId).length;
  console.log(`\nwrote ${OUT}: ${entries.length} entries, ${matched} matched, ${entries.length - matched} null`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
