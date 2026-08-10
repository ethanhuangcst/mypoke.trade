import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/lib/tcgdex/client", () => ({
  getCard: vi.fn(),
}));

vi.mock("./rag-client", () => ({
  pokeRagRetrieve: vi.fn(),
}));

vi.mock("openai", () => {
  const create = vi.fn();
  return {
    default: class OpenAI {
      chat = { completions: { create } };
      static __create = create;
    },
  };
});

vi.mock("./translate", () => ({
  runTranslate: vi.fn(),
}));

import { getCard } from "../../../src/lib/tcgdex/client";
import { pokeRagRetrieve } from "./rag-client";
import {
  ListingExistsError,
  runEstimateListing,
} from "./estimate-listing";
import OpenAI from "openai";

const getCardMock = vi.mocked(getCard);
const ragMock = vi.mocked(pokeRagRetrieve);
const openaiCreate = (
  OpenAI as unknown as { __create: ReturnType<typeof vi.fn> }
).__create;

describe("runEstimateListing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.QWEN_API_KEY = "test";
    process.env.QWEN_BASE_URL = "https://example.test/v1";
    process.env.QWEN_CHAT_MODEL = "qwen-test";
  });

  it("should_throw_LISTING_EXISTS_when_tcgdex_has_usd", async () => {
    getCardMock.mockResolvedValue({
      id: "base1-4",
      name: "Charizard",
      localId: "4",
      priceUsd: 100,
      priceUpdatedAt: "2026-01-01",
      printLanguage: "en",
      setName: "Base",
    } as Awaited<ReturnType<typeof getCard>>);

    await expect(
      runEstimateListing({ tcgdex_card_id: "base1-4" }),
    ).rejects.toBeInstanceOf(ListingExistsError);
    expect(ragMock).not.toHaveBeenCalled();
    expect(openaiCreate).not.toHaveBeenCalled();
  });

  it("should_return_ai_price_source_when_listing_absent", async () => {
    getCardMock.mockResolvedValue({
      id: "promo-1",
      name: "Promo",
      localId: "1",
      priceUsd: null,
      priceUpdatedAt: null,
      printLanguage: "en",
      setName: "Promo",
    } as Awaited<ReturnType<typeof getCard>>);

    ragMock.mockResolvedValue({
      ok: true,
      data: {
        chunks: [
          {
            sourceId: "self-market-vs-listing",
            excerpt: "Market vs listing",
            topics: ["pricing.semantics"],
          },
        ],
        corpusVersion: 2,
        cacheHit: false,
      },
    });

    openaiCreate.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              value_usd: 12.5,
              currency: "USD",
              summary: "AI reference for this printing; no marketplace listing.",
              sources: {
                rag: { source_ids: ["self-market-vs-listing"], unavailable: false },
                llm: { notes: "Thin promo market" },
                mcp_listing: null,
              },
              price_source: "ai",
              disclaimer_key: "agent.disclaimer.listing_estimate",
              confidence: 0.4,
            }),
          },
        },
      ],
    });

    const result = await runEstimateListing({
      tcgdex_card_id: "promo-1",
      locale: "en",
    });

    expect(result.price_source).toBe("ai");
    expect(result.disclaimer_key).toBe("agent.disclaimer.listing_estimate");
    expect(result.value_usd).toBe(12.5);
    expect(result.sources.mcp_listing).toBeNull();
    expect(result.sources.rag.source_ids).toContain("self-market-vs-listing");
    expect(ragMock).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: "listing_estimate",
        tcgdexCardId: "promo-1",
      }),
    );
  });

  it("should_throw_MCP_FAILED_when_getCard_rejects", async () => {
    getCardMock.mockRejectedValue(new Error("mcp down"));
    await expect(
      runEstimateListing({ tcgdex_card_id: "x" }),
    ).rejects.toMatchObject({ message: "MCP_FAILED" });
  });

  it("should_throw_LLM_FAILED_when_chat_rejects", async () => {
    getCardMock.mockResolvedValue({
      id: "promo-1",
      name: "Promo",
      localId: "1",
      priceUsd: null,
      priceUpdatedAt: null,
      printLanguage: "en",
      setName: "Promo",
    } as Awaited<ReturnType<typeof getCard>>);
    ragMock.mockResolvedValue({ ok: false });
    openaiCreate.mockRejectedValue(new Error("dashscope"));
    await expect(
      runEstimateListing({ tcgdex_card_id: "promo-1" }),
    ).rejects.toMatchObject({ message: "LLM_FAILED" });
  });

  it("should_mark_rag_unavailable_when_retrieve_fails", async () => {
    getCardMock.mockResolvedValue({
      id: "promo-1",
      name: "Promo",
      localId: "1",
      priceUsd: null,
      priceUpdatedAt: null,
      printLanguage: "en",
      setName: "Promo",
    } as Awaited<ReturnType<typeof getCard>>);
    ragMock.mockResolvedValue({ ok: false });
    openaiCreate.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              value_usd: 1,
              currency: "USD",
              summary: "Thin market reference.",
              sources: {
                rag: { source_ids: [], unavailable: true },
                llm: { notes: "n" },
                mcp_listing: null,
              },
              price_source: "ai",
              disclaimer_key: "agent.disclaimer.listing_estimate",
              confidence: 0.2,
            }),
          },
        },
      ],
    });
    const result = await runEstimateListing({ tcgdex_card_id: "promo-1" });
    expect(result.sources.rag.unavailable).toBe(true);
    expect(result.sources.rag.source_ids).toEqual([]);
    expect(result.price_source).toBe("ai");
  });
});
