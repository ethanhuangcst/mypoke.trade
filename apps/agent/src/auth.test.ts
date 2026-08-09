import { describe, expect, it } from "vitest";
import { isAuthorized } from "./auth";

describe("isAuthorized", () => {
  it("should_accept_bearer_token_when_matches", () => {
    expect(
      isAuthorized(
        { headers: { authorization: "Bearer secret" } },
        "secret",
      ),
    ).toBe(true);
  });

  it("should_accept_x_agent_token_when_matches", () => {
    expect(
      isAuthorized({ headers: { "x-agent-token": "secret" } }, "secret"),
    ).toBe(true);
  });

  it("should_reject_when_token_mismatch", () => {
    expect(
      isAuthorized(
        { headers: { authorization: "Bearer wrong" } },
        "secret",
      ),
    ).toBe(false);
  });

  it("should_reject_when_expected_empty", () => {
    expect(
      isAuthorized({ headers: { authorization: "Bearer x" } }, ""),
    ).toBe(false);
  });
});
