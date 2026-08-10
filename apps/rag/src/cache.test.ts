import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildCacheKey,
  cacheSize,
  clearCache,
  defaultTtlMs,
  readCache,
  writeCache,
} from "./cache";

describe("rag cache", () => {
  beforeEach(() => clearCache());
  afterEach(() => clearCache());

  it("should_build_stable_key_collapsing_optional_fields", () => {
    const base = buildCacheKey({
      tcgdexCardId: "base1-4",
      purpose: "valuation",
    });
    const withOptionals = buildCacheKey({
      tcgdexCardId: "base1-4",
      purpose: "valuation",
      conditionCode: undefined,
      printLang: undefined,
      uiLocale: undefined,
    });
    expect(base).toBe(withOptionals);
    expect(base).toBe("rag:cache:base1-4:valuation:::");
  });

  it("should_distinguish_keys_by_every_field", () => {
    const a = buildCacheKey({
      tcgdexCardId: "base1-4",
      purpose: "valuation",
    });
    const b = buildCacheKey({
      tcgdexCardId: "base1-4",
      purpose: "condition",
    });
    const c = buildCacheKey({
      tcgdexCardId: "base1-4",
      purpose: "valuation",
      conditionCode: "NM",
    });
    const d = buildCacheKey({
      tcgdexCardId: "base1-4",
      purpose: "valuation",
      uiLocale: "ja",
    });
    expect(new Set([a, b, c, d]).size).toBe(4);
  });

  it("should_read_and_write_cache", () => {
    const key = buildCacheKey({
      tcgdexCardId: "x",
      purpose: "valuation",
    });
    expect(readCache(key)).toBeUndefined();
    writeCache(key, { chunks: [], corpusVersion: 1, cacheHit: false });
    expect(readCache(key)).toEqual({
      chunks: [],
      corpusVersion: 1,
      cacheHit: false,
    });
    expect(cacheSize()).toBe(1);
  });

  it("should_expire_entries_after_ttl", () => {
    const key = buildCacheKey({
      tcgdexCardId: "x",
      purpose: "valuation",
    });
    writeCache(key, { chunks: [], corpusVersion: 1, cacheHit: false }, 5);
    expect(readCache(key)).toBeDefined();
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(readCache(key)).toBeUndefined();
        resolve();
      }, 20);
    });
  });

  it("should_use_env_ttl_when_set", () => {
    process.env.RAG_CACHE_TTL_MS = "12345";
    expect(defaultTtlMs()).toBe(12345);
    delete process.env.RAG_CACHE_TTL_MS;
    expect(defaultTtlMs()).toBe(5 * 60 * 1000);
  });
});
