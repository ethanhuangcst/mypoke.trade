import { describe, expect, it } from "vitest";
import { shouldTranslateCard } from "./should-translate";

describe("shouldTranslateCard", () => {
  it("should_translate_when_zhCN_and_english_print", () => {
    expect(shouldTranslateCard("zh-CN", "en")).toBe(true);
  });

  it("should_translate_when_ja_and_english_print", () => {
    expect(shouldTranslateCard("ja", "en")).toBe(true);
  });

  it("should_skip_when_en_locale", () => {
    expect(shouldTranslateCard("en", "en")).toBe(false);
  });

  it("should_skip_when_non_english_print", () => {
    expect(shouldTranslateCard("zh-CN", "ja")).toBe(false);
    expect(shouldTranslateCard("zh-CN", "zh-tw")).toBe(false);
  });
});
