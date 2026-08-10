/**
 * Web BFF client for poke-rag.
 *
 * M10 only wires the fire-and-forget prefetch path: when a visitor opens an
 * official card, the cards API schedules a prefetch so the in-process RAG
 * cache is warmed for a later valuate. The HTTP response never waits on it.
 */

const PREFETCH_TIMEOUT_MS = 3_000;

function ragBaseUrl(): string {
  return (process.env.RAG_BASE_URL ?? "http://127.0.0.1:3102").replace(
    /\/$/,
    "",
  );
}

function ragToken(): string | null {
  const token = process.env.RAG_SERVICE_TOKEN;
  return token ? token : null;
}

export type PokeRagPrefetchInput = {
  tcgdexCardId: string;
  conditionCode?: string;
  purpose?: "valuation" | "condition" | "variant" | "listing_estimate";
  uiLocale?: "zh-CN" | "ja" | "en";
};

/**
 * Fire-and-forget prefetch. Never throws; callers must not await it on the
 * critical response path (use Next.js `after()` so it runs after flush).
 */
export async function pokeRagPrefetch(
  input: PokeRagPrefetchInput,
): Promise<void> {
  const token = ragToken();
  if (!token) return;
  try {
    await fetch(`${ragBaseUrl()}/v1/prefetch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tcgdexCardId: input.tcgdexCardId,
        conditionCode: input.conditionCode,
        purpose: input.purpose ?? "valuation",
        uiLocale: input.uiLocale,
      }),
      signal: AbortSignal.timeout(PREFETCH_TIMEOUT_MS),
    });
  } catch {
    // Prefetch is best-effort; silently degrade.
  }
}
