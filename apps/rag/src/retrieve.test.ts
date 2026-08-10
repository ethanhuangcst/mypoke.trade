import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "./cache";

// embedQuery is the only external side-effect of retrieve besides the pool.
// Mock it so the test never calls the embedding API.
vi.mock("./embed", () => ({
  embedQuery: vi.fn(async () => [0.1, 0.2, 0.3]),
  vectorLiteral: (values: number[]) => `[${values.join(",")}]`,
}));

import { retrieveChunks } from "./retrieve";
import { embedQuery } from "./embed";

type FakePool = {
  query: ReturnType<typeof vi.fn>;
};

function makePool(rows: unknown[]): FakePool {
  return {
    query: vi.fn(async () => ({ rows })),
  };
}

const baseBody = {
  tcgdexCardId: "base1-4",
  purpose: "valuation" as const,
};

describe("retrieveChunks cache", () => {
  beforeEach(() => {
    clearCache();
    vi.mocked(embedQuery).mockClear();
  });
  afterEach(() => clearCache());

  it("should_run_vector_search_on_miss_and_write_cache", async () => {
    const pool = makePool([
      {
        source_id: "s1",
        content: "excerpt",
        source_url: null,
        topics: ["valuation.disclaimer"],
        corpus_version: 1,
      },
    ]);
    const result = await retrieveChunks(pool as unknown as Parameters<typeof retrieveChunks>[0], baseBody);
    expect(result.cacheHit).toBe(false);
    expect(result.chunks).toHaveLength(1);
    expect(embedQuery).toHaveBeenCalledTimes(1);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it("should_return_cached_result_without_embedding_on_hit", async () => {
    const pool = makePool([
      {
        source_id: "s1",
        content: "excerpt",
        source_url: null,
        topics: [],
        corpus_version: 1,
      },
    ]);
    await retrieveChunks(pool as unknown as Parameters<typeof retrieveChunks>[0], baseBody);
    vi.mocked(embedQuery).mockClear();
    pool.query.mockClear();

    const hit = await retrieveChunks(pool as unknown as Parameters<typeof retrieveChunks>[0], baseBody);
    expect(hit.cacheHit).toBe(true);
    expect(hit.chunks).toHaveLength(1);
    expect(embedQuery).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("should_degrade_to_empty_on_pool_error_without_caching", async () => {
    const pool = makePool([]);
    pool.query.mockRejectedValueOnce(new Error("db down"));
    const result = await retrieveChunks(pool as unknown as Parameters<typeof retrieveChunks>[0], baseBody);
    expect(result.chunks).toEqual([]);
    expect(result.cacheHit).toBe(false);
    // A second call should still attempt the search (nothing cached).
    pool.query.mockResolvedValueOnce({ rows: [] });
    await retrieveChunks(pool as unknown as Parameters<typeof retrieveChunks>[0], baseBody);
    expect(embedQuery).toHaveBeenCalledTimes(2);
  });

  it("should_hit_condition_agnostic_fallback_from_prefetch", async () => {
    const pool = makePool([
      {
        source_id: "s1",
        content: "excerpt",
        source_url: null,
        topics: [],
        corpus_version: 1,
      },
    ]);
    // Prefetch without conditionCode warms the condition-agnostic key.
    await retrieveChunks(pool as unknown as Parameters<typeof retrieveChunks>[0], baseBody);
    vi.mocked(embedQuery).mockClear();
    pool.query.mockClear();

    // A later valuate retrieve WITH conditionCode should hit the fallback
    // without re-embedding.
    const hit = await retrieveChunks(
      pool as unknown as Parameters<typeof retrieveChunks>[0],
      { ...baseBody, conditionCode: "LP" },
    );
    expect(hit.cacheHit).toBe(true);
    expect(hit.chunks).toHaveLength(1);
    expect(embedQuery).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
  });
});
