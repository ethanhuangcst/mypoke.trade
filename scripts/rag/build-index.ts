/**
 * Offline ingest: knowledge/corpus → DashScope embeddings → RAG pgvector.
 * Transactional replace: on failure ROLLBACK keeps the prior index.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import pg from "pg";
import { chunkBody, parseCorpusMarkdown } from "../../apps/rag/src/frontmatter";
import { embedTexts, vectorLiteral } from "../../apps/rag/src/embed";
import { loadRepoEnv } from "../../apps/rag/src/load-env";
import { ragDatabaseUrl } from "../../apps/rag/src/db";

loadRepoEnv();

type PendingChunk = {
  source_id: string;
  corpus_version: number;
  content: string;
  topics: string[];
  print_langs: string[];
  locale: string;
  source_url?: string;
};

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

async function ensureSchema(client: pg.Client): Promise<void> {
  const sqlPath = resolve(process.cwd(), "apps/rag/sql/init.sql");
  await client.query(readFileSync(sqlPath, "utf8"));
}

async function main() {
  const corpusRoot = resolve(process.cwd(), "knowledge/corpus");
  const files = walkMarkdown(corpusRoot);
  if (!files.length) {
    throw new Error(`No corpus files under ${corpusRoot}`);
  }

  const pending: PendingChunk[] = [];
  for (const file of files) {
    const doc = parseCorpusMarkdown(readFileSync(file, "utf8"));
    for (const content of chunkBody(doc.body)) {
      pending.push({
        source_id: doc.source_id,
        corpus_version: doc.corpus_version,
        content,
        topics: doc.topics,
        print_langs: doc.print_langs.length ? doc.print_langs : ["any"],
        locale: doc.locale,
        source_url: doc.source_url,
      });
    }
  }

  console.log(
    `[rag:index] embedding ${pending.length} chunks from ${files.length} files…`,
  );
  const embeddings = await embedTexts(pending.map((p) => p.content));

  const client = new pg.Client({ connectionString: ragDatabaseUrl() });
  await client.connect();
  try {
    await ensureSchema(client);
    await client.query("BEGIN");
    await client.query("DELETE FROM rag_chunks");
    for (let i = 0; i < pending.length; i++) {
      const row = pending[i]!;
      const emb = embeddings[i]!;
      await client.query(
        `INSERT INTO rag_chunks
          (source_id, corpus_version, content, embedding, topics, print_langs, locale, source_url)
         VALUES ($1, $2, $3, $4::vector, $5, $6, $7, $8)`,
        [
          row.source_id,
          row.corpus_version,
          row.content,
          vectorLiteral(emb),
          row.topics,
          row.print_langs,
          row.locale,
          row.source_url ?? null,
        ],
      );
    }
    await client.query("COMMIT");
    const count = await client.query<{ n: string }>(
      "SELECT count(*)::text AS n FROM rag_chunks",
    );
    console.log(`[rag:index] ok — ${count.rows[0]?.n ?? "?"} chunks indexed`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("[rag:index] failed — prior index kept if any", err);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
