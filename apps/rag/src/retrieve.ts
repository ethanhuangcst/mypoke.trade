import type pg from "pg";
import { z } from "zod";
import { embedQuery, vectorLiteral } from "./embed";

export const retrieveBodySchema = z.object({
  tcgdexCardId: z.string().min(1),
  conditionCode: z.enum(["NM", "LP", "MP", "HP", "DMG"]).optional(),
  printLang: z.string().optional(),
  purpose: z.enum(["valuation", "condition", "variant"]),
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

function buildQueryText(body: RetrieveBody): string {
  const parts = [
    `purpose ${body.purpose}`,
    `card ${body.tcgdexCardId}`,
    body.conditionCode ? `condition ${body.conditionCode}` : "",
    "valuation disclaimer pricing semantics condition grades market price",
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
    return await Promise.race([
      run(),
      new Promise<RetrieveResult>((_, reject) => {
        setTimeout(() => reject(new Error("RETRIEVE_TIMEOUT")), timeoutMs);
      }),
    ]);
  } catch (err) {
    console.error("[rag] retrieve degraded", err);
    return { chunks: [], corpusVersion, cacheHit: false };
  }
}
