import { describe, expect, it } from "vitest";
import {
  looksPrimarilyLatin,
  summaryLocaleInstruction,
} from "./locale-text";

describe("looksPrimarilyLatin", () => {
  it("should_detect_english_summary", () => {
    expect(
      looksPrimarilyLatin(
        "Reference estimate based on TCGdex market anchor for NM.",
      ),
    ).toBe(true);
  });

  it("should_detect_chinese_summary", () => {
    expect(
      looksPrimarilyLatin("参考估价基于 TCGdex 市价锚点，按 LP 品相下调。"),
    ).toBe(false);
  });
});

describe("summaryLocaleInstruction", () => {
  it("should_mention_simplified_chinese_for_zhCN", () => {
    expect(summaryLocaleInstruction("zh-CN")).toMatch(/Simplified Chinese/i);
  });
});
