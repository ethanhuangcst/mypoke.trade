import { afterEach, describe, expect, it, vi } from "vitest";
import { imageSearch } from "./client";

describe("imageSearch client error mapping", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.AGENT_SERVICE_TOKEN;
  });

  it("should_remap_invalid_request_404_to_unavailable", async () => {
    process.env.AGENT_SERVICE_TOKEN = "test-token";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 404,
        json: async () => ({
          ok: false,
          error_code: "NO_MATCH",
          retryable: false,
          message_key: "error.invalid_request",
        }),
      }),
    );

    const res = await imageSearch({ image_ref: "data:image/jpeg;base64,aa" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.message_key).toBe("error.agent.unavailable");
      expect(res.error_code).toBe("LLM_FAILED");
    }
  });

  it("should_remap_invalid_request_502_to_image_search_failed", async () => {
    process.env.AGENT_SERVICE_TOKEN = "test-token";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 502,
        json: async () => ({
          ok: false,
          error_code: "LLM_FAILED",
          retryable: true,
          message_key: "error.invalid_request",
        }),
      }),
    );

    const res = await imageSearch({ image_ref: "data:image/jpeg;base64,aa" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.message_key).toBe("error.agent.image_search_failed");
    }
  });
});
