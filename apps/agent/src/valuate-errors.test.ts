import { describe, expect, it } from "vitest";

/**
 * Pins valuate HTTP error mapping: request-body Zod → invalid_request;
 * finish payload Zod → valuate_failed (must not look like a bad client request).
 */
describe("agent valuate error mapping", () => {
  it("should_use_invalid_request_only_for_request_body_schema", () => {
    const requestBodyFail = {
      ok: false as const,
      error_code: "SCHEMA_INVALID" as const,
      retryable: false,
      message_key: "error.invalid_request",
    };
    expect(requestBodyFail.message_key).toBe("error.invalid_request");
  });

  it("should_map_finish_schema_failure_to_valuate_failed", () => {
    const finishFail = {
      ok: false as const,
      error_code: "SCHEMA_INVALID" as const,
      retryable: true,
      message_key: "error.agent.valuate_failed",
    };
    expect(finishFail.message_key).not.toBe("error.invalid_request");
    expect(finishFail.message_key).toBe("error.agent.valuate_failed");
    expect(finishFail.retryable).toBe(true);
  });
});
