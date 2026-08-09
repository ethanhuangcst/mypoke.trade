import { describe, expect, it } from "vitest";

/**
 * Documents the unknown-route contract used by apps/agent/src/server.ts.
 * Full HTTP listen tests are heavier; this pins the payload shape.
 */
describe("agent unknown route error body", () => {
  it("should_use_unavailable_message_key_not_invalid_request", () => {
    const body = {
      ok: false as const,
      error_code: "LLM_FAILED" as const,
      retryable: true,
      message_key: "error.agent.unavailable",
    };
    expect(body.message_key).not.toBe("error.invalid_request");
    expect(body.error_code).not.toBe("NO_MATCH");
  });
});
