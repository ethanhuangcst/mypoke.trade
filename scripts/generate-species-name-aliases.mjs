/**
 * Regenerates src/lib/pokemon/species-name-aliases.json from PokeAPI.
 * Usage: node scripts/generate-species-name-aliases.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://pokeapi.co/api/v2/pokemon-species";
const LANGS = new Set(["en", "zh-hans", "zh-hant", "ja", "ja-hrkt"]);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEST = path.join(
  __dirname,
  "../src/lib/pokemon/species-name-aliases.json",
);

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function mapPool(urls, concurrency, fn) {
  let i = 0;
  async function worker() {
    while (i < urls.length) {
      const idx = i++;
      await fn(urls[idx]);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
}

const listing = await fetchJson(`${BASE}?limit=2000`);
const urls = listing.results.map((r) => r.url);
console.log("species=", urls.length);

const alias = new Map();
const enToZhHant = new Map();
const enToZhHans = new Map();
const enToJa = new Map();
let done = 0;
await mapPool(urls, 20, async (url) => {
  const d = await fetchJson(url);
  const names = {};
  for (const n of d.names) {
    if (LANGS.has(n.language.name)) names[n.language.name] = n.name;
  }
  const en = names.en;
  if (!en) return;
  for (const [lang, name] of Object.entries(names)) {
    if (lang === "en") continue;
    const key = String(name).trim();
    if (!key || key === en) continue;
    if (!alias.has(key)) alias.set(key, en);
  }
  if (names["zh-hant"]) enToZhHant.set(en, names["zh-hant"]);
  if (names["zh-hans"]) enToZhHans.set(en, names["zh-hans"]);
  if (names.ja) enToJa.set(en, names.ja);
  done += 1;
  if (done % 100 === 0) {
    console.log(`done ${done}/${urls.length} aliases=${alias.size}`);
  }
});

const sortObj = (m) =>
  Object.fromEntries(
    [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "en")),
  );

const out = {
  _meta: {
    source: "pokeapi.co/api/v2/pokemon-species",
    generated: new Date().toISOString().slice(0, 10),
    languages: ["ja", "ja-hrkt", "zh-hans", "zh-hant"],
    count: alias.size,
  },
  aliases: sortObj(alias),
  enToZhHant: sortObj(enToZhHant),
  enToZhHans: sortObj(enToZhHans),
  enToJa: sortObj(enToJa),
};
fs.mkdirSync(path.dirname(DEST), { recursive: true });
fs.writeFileSync(DEST, `${JSON.stringify(out, null, 2)}\n`);
console.log("wrote", DEST, "count", out._meta.count);
