import { describe, expect, it } from "vitest";
import {
  agentErrorSchema,
  parseFinishPayload,
  safeParseFinishPayload,
} from "./schemas";

describe("agent finish schemas", () => {
  it("parses finish_image_search", () => {
    const payload = parseFinishPayload("image_search", {
      candidates: [
        {
          id: "base1-4",
          name: "Charizard",
          localId: "4",
          set: "Base Set",
          score: 0.9,
        },
      ],
      clues: {
        name: "Charizard",
        nameTranslated: "喷火龙",
        localId: "4",
        ability: { original: "Energy Burn", translated: "能量燃烧" },
        attack: {
          original: "Fire Spin",
          translated: "火焰旋涡",
          damage: "100",
        },
        rawText: ["Charizard", "4/102"],
        confidence: 0.85,
      },
    });

    expect(payload.candidates).toHaveLength(1);
    expect(payload.clues.name).toBe("Charizard");
    expect(payload.clues.nameTranslated).toBe("喷火龙");
    expect(payload.clues.attack?.damage).toBe("100");
  });

  it("accepts null attack and ability (trainer cards with no attack)", () => {
    const payload = parseFinishPayload("image_search", {
      candidates: [],
      clues: {
        name: "Bill",
        localId: "91",
        ability: null,
        attack: null,
        rawText: ["Bill", "91"],
        confidence: 0.7,
      },
    });
    expect(payload.clues.name).toBe("Bill");
    expect(payload.clues.attack).toBeNull();
    expect(payload.clues.ability).toBeNull();
  });

  it("accepts non-standard printLanguage codes (e.g. fr/it)", () => {
    const payload = parseFinishPayload("image_search", {
      candidates: [],
      clues: {
        name: "Dracaufeu",
        localId: "041",
        printLanguage: "fr",
        rawText: ["Dracaufeu", "041"],
        confidence: 0.6,
      },
    });
    expect(payload.clues.printLanguage).toBe("fr");
  });

  it("parses finish_condition_suggestion with required disclaimer_key", () => {
    const payload = parseFinishPayload("suggest_condition", {
      condition_code: "LP",
      rationale: "Minor edge wear.",
      disclaimer_key: "agent.disclaimer.condition_suggestion",
    });

    expect(payload.condition_code).toBe("LP");
  });

  it("rejects invalid condition_code", () => {
    const result = safeParseFinishPayload("suggest_condition", {
      condition_code: "PSA10",
      disclaimer_key: "agent.disclaimer.condition_suggestion",
    });
    expect(result.success).toBe(false);
  });

  it("parses finish_valuation with mcp/rag/llm sources", () => {
    const payload = parseFinishPayload("valuate", {
      value_usd: 142.5,
      currency: "USD",
      summary: "Reference estimate adjusted for LP.",
      sources: {
        mcp: {
          card_id: "base1-4",
          price_usd: 180,
          updated_at: "2026-08-01T12:00:00Z",
        },
        rag: {
          source_ids: ["tcgplayer-market-price-help"],
          unavailable: false,
        },
        llm: {
          notes: "Applied LP discount from NM anchor.",
        },
      },
      disclaimer_key: "agent.disclaimer.valuation",
    });

    expect(payload.currency).toBe("USD");
    expect(payload.sources.rag.source_ids).toContain(
      "tcgplayer-market-price-help",
    );
  });

  it("parses finish_valuation with rag unavailable", () => {
    const payload = parseFinishPayload("valuate", {
      value_usd: 100,
      currency: "USD",
      summary: "MCP anchor only.",
      sources: {
        mcp: { card_id: "base1-4", price_usd: 120 },
        rag: { source_ids: [], unavailable: true },
      },
      disclaimer_key: "agent.disclaimer.valuation",
    });

    expect(payload.sources.rag.unavailable).toBe(true);
  });

  it("parses finish_translation", () => {
    const payload = parseFinishPayload("translate", {
      fields: { name: "喷火龙", description: "……" },
      source_locale: "en",
      target_locale: "zh-CN",
      disclaimer_key: "agent.disclaimer.translation",
    });

    expect(payload.target_locale).toBe("zh-CN");
  });

  it("parses structured agent error", () => {
    const error = agentErrorSchema.parse({
      ok: false,
      error_code: "MCP_FAILED",
      retryable: true,
      message_key: "agent.error.mcp_failed",
    });

    expect(error.error_code).toBe("MCP_FAILED");
    expect(error.message_key).not.toContain("Timeout");
  });
});
