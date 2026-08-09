import { describe, expect, it } from "vitest";
import { loginPathWithNext, sanitizeReturnUrl } from "./return-url";

describe("sanitizeReturnUrl", () => {
  it("should_return_fallback_when_missing", () => {
    expect(sanitizeReturnUrl(null)).toBe("/catalog");
    expect(sanitizeReturnUrl(undefined, "/binder")).toBe("/binder");
  });

  it("should_allow_relative_path_with_query", () => {
    expect(
      sanitizeReturnUrl("/zh-CN/search?q=Charizard&printLang=en"),
    ).toBe("/zh-CN/search?q=Charizard&printLang=en");
  });

  it("should_reject_protocol_relative_and_absolute_urls", () => {
    expect(sanitizeReturnUrl("//evil.example/phish")).toBe("/catalog");
    expect(sanitizeReturnUrl("https://evil.example")).toBe("/catalog");
    expect(sanitizeReturnUrl("/\\evil")).toBe("/catalog");
    expect(sanitizeReturnUrl("catalog")).toBe("/catalog");
  });

  it("should_reject_encoded_protocol_relative", () => {
    expect(sanitizeReturnUrl("/%2F%2Fevil.example")).toBe("/catalog");
  });
});

describe("loginPathWithNext", () => {
  it("should_encode_safe_next_query", () => {
    expect(loginPathWithNext("/zh-CN/binder")).toBe(
      `/login?next=${encodeURIComponent("/zh-CN/binder")}`,
    );
  });
});
