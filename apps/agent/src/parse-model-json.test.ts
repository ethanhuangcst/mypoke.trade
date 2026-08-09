import { describe, expect, it } from "vitest";
import { extractJsonObject } from "./parse-model-json";

describe("extractJsonObject", () => {
  it("should_parse_raw_json_object", () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
  });

  it("should_parse_fenced_json", () => {
    const text = 'Here:\n```json\n{"fields":{"name":"喷火龙"}}\n```\n';
    expect(extractJsonObject(text)).toEqual({ fields: { name: "喷火龙" } });
  });

  it("should_throw_when_empty", () => {
    expect(() => extractJsonObject("   ")).toThrow(/EMPTY/);
  });
});
