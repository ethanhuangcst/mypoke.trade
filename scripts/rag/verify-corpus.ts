/**
 * RAG-CORP-001 / RAG-CORP-002: assert knowledge/corpus frontmatter + §4 source_ids.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseCorpusMarkdown } from "../../apps/rag/src/frontmatter";

/** All source_ids from specs/rag/rag-design.md §4.1–4.4 */
export const REQUIRED_SOURCE_IDS = [
  // 4.1
  "tcgplayer-conditioning-guide",
  "tcgplayer-conditioning-pr",
  "psa-grading-standards",
  "psa-grade-explanation",
  "psa-grader-notes",
  "cardmarket-card-condition",
  "cardmarket-incorrect-grade",
  "cardmarket-seller-guide",
  "eyevo-jp-condition-guide",
  "ka-nabell-jp-conditions",
  "grand-my-jp-handling",
  "shiraishi-jp-buyback",
  "self-tcgplayer-five-grade-map",
  "self-raw-vs-psa",
  "self-grading-subjectivity",
  // 4.2
  "tcgplayer-market-price-help",
  "tcgplayer-price-points-help",
  "invelocity-market-price-explained",
  "pokemonpricing-market-price-limits",
  "self-market-vs-listing",
  "self-condition-price-independence",
  "self-valuation-disclaimer",
  // 4.3
  "tcgplayer-rarity-help",
  "pokemon-sv-rarity-news",
  "pokemon-tcg-database-help",
  "bulbapedia-holofoil",
  "cardmarket-pokemon-listing",
  "pokemon-carddex-pdf",
  "bindercollection-rarities-guide",
  // 4.4
  "pokemon-support-counterfeit",
  "beckett-spot-fake",
  "psa-cert-verification",
  "self-auth-checklist",
] as const;

const ALLOWED_TOPICS = new Set([
  "condition.standard",
  "condition.defects",
  "condition.psa-bridge",
  "condition.regional-ja",
  "pricing.semantics",
  "pricing.liquidity",
  "variant.rarity",
  "variant.finish",
  "auth.counterfeit",
  "valuation.disclaimer",
]);

function walkMarkdown(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, name.name);
    if (name.isDirectory()) {
      walkMarkdown(full, out);
    } else if (
      name.isFile() &&
      name.name.endsWith(".md") &&
      !name.name.startsWith("_") &&
      name.name !== "README.md"
    ) {
      out.push(full);
    }
  }
  return out;
}

function main() {
  const corpusRoot = resolve(process.cwd(), "knowledge/corpus");
  const files = walkMarkdown(corpusRoot);
  const errors: string[] = [];
  const found = new Set<string>();

  for (const file of files) {
    let doc;
    try {
      doc = parseCorpusMarkdown(readFileSync(file, "utf8"));
    } catch (err) {
      errors.push(`${file}: ${(err as Error).message}`);
      continue;
    }
    if (!doc.source_id) errors.push(`${file}: missing source_id`);
    if (!doc.source_type) errors.push(`${file}: missing source_type`);
    if (!doc.locale) errors.push(`${file}: missing locale`);
    if (!doc.license_note) errors.push(`${file}: missing license_note`);
    if (!Number.isFinite(doc.corpus_version)) {
      errors.push(`${file}: invalid corpus_version`);
    }
    if (!doc.topics.length) errors.push(`${file}: empty topics`);
    for (const topic of doc.topics) {
      if (!ALLOWED_TOPICS.has(topic)) {
        errors.push(`${file}: unknown topic ${topic}`);
      }
    }
    if (found.has(doc.source_id)) {
      errors.push(`${file}: duplicate source_id ${doc.source_id}`);
    }
    found.add(doc.source_id);
  }

  for (const id of REQUIRED_SOURCE_IDS) {
    if (!found.has(id)) errors.push(`missing required source_id: ${id}`);
  }

  if (errors.length) {
    console.error(`[rag:verify-corpus] FAIL (${errors.length} issues)`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log(
    `[rag:verify-corpus] OK — ${found.size} files, ${REQUIRED_SOURCE_IDS.length} required ids present`,
  );
}

main();
