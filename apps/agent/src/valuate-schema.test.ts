import { describe, expect, it } from "vitest";
import { finishValuationSchema } from "../../../src/agent/schemas";

describe("finishValuationSchema", () => {
  it("should_accept_null_mcp_price_fields_from_model", () => {
    const parsed = finishValuationSchema.parse({
      value_usd: 1.5,
      currency: "USD",
      summary: "Reference estimate for LP.",
      sources: {
        mcp: {
          card_id: "basep-1",
          price_usd: null,
          updated_at: null,
        },
        rag: { source_ids: ["self-valuation-disclaimer"], unavailable: false },
      },
      disclaimer_key: "agent.disclaimer.valuation",
    });
    expect(parsed.sources.mcp.price_usd).toBeNull();
    expect(parsed.value_usd).toBe(1.5);
  });
});
