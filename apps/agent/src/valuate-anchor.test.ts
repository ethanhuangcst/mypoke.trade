import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/lib/tcgdex/client", () => ({
  getCard: vi.fn(),
}));

vi.mock("./rag-client", () => ({
  pokeRagRetrieve: vi.fn(),
}));

vi.mock("./estimate-listing", () => ({
  ListingExistsError: class ListingExistsError extends Error {
    listingUsd: number;
    constructor(listingUsd: number) {
      super("LISTING_EXISTS");
      this.listingUsd = listingUsd;
    }
  },
  runEstimateListing: vi.fn(),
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
import { runEstimateListing } from "./estimate-listing";
import { runValuate } from "./valuate";
import OpenAI from "openai";

const getCardMock = vi.mocked(getCard);
const ragMock = vi.mocked(pokeRagRetrieve);
const estimateMock = vi.mocked(runEstimateListing);
const openaiCreate = (
  OpenAI as unknown as { __create: ReturnType<typeof vi.fn> }
).__create;

describe("runValuate ai listing anchor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.QWEN_API_KEY = "test";
    process.env.QWEN_BASE_URL = "https://example.test/v1";
    process.env.QWEN_CHAT_MODEL = "qwen-test";
    ragMock.mockResolvedValue({
      ok: true,
      data: {
        chunks: [
          {
            sourceId: "self-condition-price-independence",
            excerpt: "grades differ",
            topics: ["pricing.semantics"],
          },
        ],
        corpusVersion: 2,
        cacheHit: false,
      },
    });
  });

  it("should_use_ai_listing_anchor_when_mcp_price_missing", async () => {
    getCardMock.mockResolvedValue({
      id: "basep-1",
      name: "Pikachu",
      localId: "1",
      priceUsd: null,
      priceUpdatedAt: null,
      printLanguage: "en",
      setName: "Promo",
    } as Awaited<ReturnType<typeof getCard>>);

    estimateMock.mockResolvedValue({
      value_usd: 8.5,
      currency: "USD",
      summary: "AI printing reference",
      sources: {
        rag: { source_ids: ["self-market-vs-listing"], unavailable: false },
        mcp_listing: null,
      },
      price_source: "ai",
      disclaimer_key: "agent.disclaimer.listing_estimate",
    });

    // Model wrongly returns 0 — orchestrator must fall back from AI anchor.
    openaiCreate.mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              value_usd: 0,
              currency: "USD",
              summary: "No MCP price, cannot value.",
              sources: {
                mcp: { card_id: "basep-1", price_usd: null },
                rag: {
                  source_ids: ["self-condition-price-independence"],
                  unavailable: false,
                },
                llm: { notes: "empty mcp" },
              },
              disclaimer_key: "agent.disclaimer.valuation",
            }),
          },
        },
      ],
    });

    const result = await runValuate({
      tcgdex_card_id: "basep-1",
      condition_code: "LP",
      locale: "en",
    });

    expect(estimateMock).toHaveBeenCalled();
    expect(result.value_usd).toBe(7.23); // 8.5 * 0.85
    expect(result.value_usd).toBeGreaterThan(0);
  });
});
