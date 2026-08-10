export type RagChunk = {
  sourceId: string;
  excerpt: string;
  sourceUrl?: string;
  topics: string[];
};

export type RagRetrieveResponse = {
  chunks: RagChunk[];
  corpusVersion: number;
  cacheHit: boolean;
};

export async function pokeRagRetrieve(input: {
  tcgdexCardId: string;
  /** Required for valuation/condition; optional for listing_estimate. */
  conditionCode?: string;
  purpose: "valuation" | "condition" | "variant" | "listing_estimate";
  uiLocale?: string;
}): Promise<{ ok: true; data: RagRetrieveResponse } | { ok: false }> {
  const base = (process.env.RAG_BASE_URL ?? "http://127.0.0.1:3102").replace(
    /\/$/,
    "",
  );
  const token = process.env.RAG_SERVICE_TOKEN ?? "";
  if (!token) {
    return { ok: false };
  }
  try {
    const res = await fetch(`${base}/v1/retrieve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tcgdexCardId: input.tcgdexCardId,
        conditionCode: input.conditionCode,
        purpose: input.purpose,
        uiLocale: input.uiLocale,
      }),
      signal: AbortSignal.timeout(
        Number(process.env.RAG_RETRIEVE_TIMEOUT_MS ?? 2500),
      ),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as RagRetrieveResponse;
    if (!data || !Array.isArray(data.chunks)) return { ok: false };
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}
