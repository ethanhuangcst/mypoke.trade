import { afterEach, describe, expect, it, vi } from "vitest";
import { clearTranslateCache } from "@/lib/agent/translate-cache";
import { POST } from "./route";

function makeRequest(body: unknown): Request {
  return new Request("http://127.0.0.1/api/agent/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/agent/translate", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    clearTranslateCache();
    delete process.env.AGENT_BASE_URL;
    delete process.env.AGENT_SERVICE_TOKEN;
  });

  it("should_return_translated_fields_when_agent_ok", async () => {
    process.env.AGENT_BASE_URL = "http://agent.test";
    process.env.AGENT_SERVICE_TOKEN = "test-token";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          task: "translate",
          result: {
            fields: { name: "喷火龙", description: "译" },
            source_locale: "en",
            target_locale: "zh-CN",
            disclaimer_key: "agent.disclaimer.translation",
          },
        }),
      ),
    );

    const res = await POST(
      makeRequest({
        fields: { name: "Charizard", description: "Fire" },
        target_locale: "zh-CN",
        cardId: "base1-4",
      }) as never,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      fields: Record<string, string>;
    };
    expect(body.ok).toBe(true);
    expect(body.fields.name).toBe("喷火龙");
  });

  it("should_ground_species_name_when_llm_swaps_pokemon", async () => {
    process.env.AGENT_BASE_URL = "http://agent.test";
    process.env.AGENT_SERVICE_TOKEN = "test-token";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          task: "translate",
          result: {
            fields: {
              name: "小球飞鱼",
              description: "它从头部顶端分泌出糖浆。",
              setName: "悖论裂隙",
            },
            source_locale: "en",
            target_locale: "zh-CN",
            disclaimer_key: "agent.disclaimer.translation",
          },
        }),
      ),
    );

    const res = await POST(
      makeRequest({
        cardId: "sv04-001",
        fields: {
          name: "Surskit",
          description:
            "It secretes a thick, sweet-scented syrup from the tip of its head.",
          setName: "Paradox Rift",
        },
        target_locale: "zh-CN",
      }) as never,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      fields: Record<string, string>;
    };
    expect(body.fields.name).toBe("溜溜糖球");
    expect(body.fields.name).not.toContain("/");
    expect(body.fields.setName).toBe("悖论裂隙");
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
          message_key: "error.agent.translate_failed",
        }, { status: 502 }),
      ),
    );

    const res = await POST(
      makeRequest({
        fields: { name: "Charizard" },
        target_locale: "zh-CN",
      }) as never,
    );
    expect(res.status).toBe(502);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("error.agent.translate_failed");
  });

  it("should_reject_invalid_body", async () => {
    const res = await POST(
      makeRequest({ target_locale: "zh-CN" }) as never,
    );
    expect(res.status).toBe(400);
  });
});
