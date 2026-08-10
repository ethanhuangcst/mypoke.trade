import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib/auth/session", () => ({
  getSessionUser: vi.fn(async () => ({ id: "user-1", email: "t@example.com" })),
}));

function makeRequest(body: unknown): Request {
  return new Request("http://127.0.0.1/api/agent/valuate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/agent/valuate", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.AGENT_BASE_URL;
    delete process.env.AGENT_SERVICE_TOKEN;
  });

  it("should_return_valuation_when_agent_ok", async () => {
    process.env.AGENT_BASE_URL = "http://agent.test";
    process.env.AGENT_SERVICE_TOKEN = "test-token";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          task: "valuate",
          result: {
            value_usd: 100,
            currency: "USD",
            summary: "Reference estimate",
            sources: {
              mcp: { card_id: "base1-4", price_usd: 120 },
              rag: { source_ids: ["self-valuation-disclaimer"], unavailable: false },
            },
            disclaimer_key: "agent.disclaimer.valuation",
          },
        }),
      ),
    );

    const res = await POST(
      makeRequest({
        tcgdexCardId: "base1-4",
        conditionCode: "LP",
        locale: "zh-CN",
      }) as never,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; value_usd: number };
    expect(body.ok).toBe(true);
    expect(body.value_usd).toBe(100);
  });

  it("should_return_message_key_when_agent_fails", async () => {
    process.env.AGENT_BASE_URL = "http://agent.test";
    process.env.AGENT_SERVICE_TOKEN = "test-token";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: false,
          error_code: "LLM_FAILED",
          retryable: true,
          message_key: "error.agent.valuate_failed",
        }),
      ),
    );

    const res = await POST(
      makeRequest({
        tcgdexCardId: "base1-4",
        conditionCode: "NM",
      }) as never,
    );
    expect(res.status).toBe(502);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("error.agent.valuate_failed");
  });

  it("should_forward_image_ref_to_agent_when_provided", async () => {
    process.env.AGENT_BASE_URL = "http://agent.test";
    process.env.AGENT_SERVICE_TOKEN = "test-token";

    const fetchMock = vi.fn(async () =>
      Response.json({
        ok: true,
        task: "valuate",
        result: {
          value_usd: 90,
          currency: "USD",
          summary: "Reference estimate with photo",
          sources: {
            mcp: { card_id: "base1-4", price_usd: 120 },
            rag: { source_ids: [], unavailable: true },
          },
          disclaimer_key: "agent.disclaimer.valuation",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      makeRequest({
        tcgdexCardId: "base1-4",
        conditionCode: "LP",
        locale: "zh-CN",
        imageRef: "data:image/jpeg;base64,AAAA",
      }) as never,
    );
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalled();
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      unknown,
      RequestInit,
    ];
    const sent = JSON.parse(String(init.body)) as {
      image_ref?: string;
      condition_code: string;
    };
    expect(sent.image_ref).toBe("data:image/jpeg;base64,AAAA");
    expect(sent.condition_code).toBe("LP");
  });
});
