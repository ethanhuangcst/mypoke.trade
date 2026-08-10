import type pg from "pg";
import { z } from "zod";
import { buildCacheKey, readCache, writeCache } from "./cache";
import { embedQuery, vectorLiteral } from "./embed";

export const retrieveBodySchema = z.object({
  tcgdexCardId: z.string().min(1),
  conditionCode: z.enum(["NM", "LP", "MP", "HP", "DMG"]).optional(),
  printLang: z.string().optional(),
  purpose: z.enum(["valuation", "condition", "variant", "listing_estimate"]),
  uiLocale: z.enum(["zh-CN", "ja", "en"]).optional(),
});

export type RetrieveBody = z.infer<typeof retrieveBodySchema>;

export type RagChunkDto = {
  sourceId: string;
  excerpt: string;
  sourceUrl?: string;
  topics: string[];
};

export type RetrieveResult = {
  chunks: RagChunkDto[];
  corpusVersion: number;
  cacheHit: boolean;
};

function purposeQueryHints(purpose: RetrieveBody["purpose"]): string {
  switch (purpose) {
    case "listing_estimate":
      return "listing estimate reference market price vs ask liquidity no marketplace override AI reference";
    case "condition":
      return "condition grades defects NM LP MP HP DMG subjectivity";
    case "variant":
      return "rarity finish holofoil reverse holo edition";
    case "valuation":
    default:
      return "valuation disclaimer pricing semantics condition grades market price";
  }
}

function buildQueryText(body: RetrieveBody): string {
  const parts = [
    `purpose ${body.purpose}`,
    `card ${body.tcgdexCardId}`,
    body.conditionCode ? `condition ${body.conditionCode}` : "",
    purposeQueryHints(body.purpose),
  ];
  return parts.filter(Boolean).join(" ");
}

export async function retrieveChunks(
  pool: pg.Pool,
  body: RetrieveBody,
): Promise<RetrieveResult> {
  const topK = Number(process.env.RAG_TOP_K ?? 6);
  const corpusVersion = Number(process.env.RAG_CORPUS_VERSION ?? 1);
  const timeoutMs = Number(process.env.RAG_RETRIEVE_TIMEOUT_MS ?? 2000);

  const cacheKey = buildCacheKey({
    tcgdexCardId: body.tcgdexCardId,
    purpose: body.purpose,
    conditionCode: body.conditionCode,
    printLang: body.printLang,
    uiLocale: body.uiLocale,
  });

  const cached = readCache<RetrieveResult>(cacheKey);
  if (cached) {
    return { ...cached, cacheHit: true };
  }

  // Condition-agnostic fallback: a prefetch (no conditionCode) warms an entry
  // that a later condition-specific valuate can reuse, since the condition's
  // effect on the retrieve embedding is minor and the LLM still receives the
  // condition in its own prompt. Promote the fallback to the specific key so a
  // repeat hit is exact.
  if (body.conditionCode) {
    const fallbackKey = buildCacheKey({
      tcgdexCardId: body.tcgdexCardId,
      purpose: body.purpose,
      conditionCode: undefined,
      printLang: body.printLang,
      uiLocale: body.uiLocale,
    });
    const fallback = readCache<RetrieveResult>(fallbackKey);
    if (fallback) {
      writeCache(cacheKey, fallback);
      return { ...fallback, cacheHit: true };
    }
  }

  const run = async (): Promise<RetrieveResult> => {
    const queryVec = await embedQuery(buildQueryText(body));
    const lit = vectorLiteral(queryVec);
    const { rows } = await pool.query<{
      source_id: string;
      content: string;
      source_url: string | null;
      topics: string[];
      corpus_version: number;
    }>(
      `SELECT source_id, content, source_url, topics, corpus_version
       FROM rag_chunks
       ORDER BY embedding <=> $1::vector
       LIMIT $2`,
      [lit, topK],
    );

    const chunks: RagChunkDto[] = rows.map((r) => ({
      sourceId: r.source_id,
      excerpt: r.content,
      sourceUrl: r.source_url ?? undefined,
      topics: r.topics ?? [],
    }));

    const version =
      rows[0]?.corpus_version != null ? rows[0].corpus_version : corpusVersion;

    return { chunks, corpusVersion: version, cacheHit: false };
  };

  try {
    const result = await Promise.race([
      run(),
      new Promise<RetrieveResult>((_, reject) => {
        setTimeout(() => reject(new Error("RETRIEVE_TIMEOUT")), timeoutMs);
      }),
    ]);
    writeCache(cacheKey, result);
    return result;
  } catch (err) {
    console.error("[rag] retrieve degraded", err);
    return { chunks: [], corpusVersion, cacheHit: false };
  }
}
