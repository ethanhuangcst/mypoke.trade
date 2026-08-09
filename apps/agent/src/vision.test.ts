import { describe, expect, it } from "vitest";
import { inferPrintLanguage, reconcileClueName } from "./vision";

describe("reconcileClueName", () => {
  it("should_keep_name_when_present_in_rawText", () => {
    const clues = reconcileClueName({
      name: "ネイティオ",
      rawText: ["ネイティオ", "HP100", "079/190"],
      confidence: 0.9,
    });
    expect(clues.name).toBe("ネイティオ");
  });

  it("should_prefer_printed_title_when_name_hallucinated", () => {
    const clues = reconcileClueName({
      name: "Necrozma",
      rawText: ["ネイティ", "HP 50", "さんれんづき"],
      printLanguage: "ja",
      confidence: 0.9,
    });
    expect(clues.name).toBe("ネイティ");
  });

  it("should_prefer_raw_title_over_wrong_kana_species", () => {
    const clues = reconcileClueName({
      name: "ニョロトノ",
      rawText: ["1進化", "ネイティオ", "HP 100", "アカシックセンス"],
      printLanguage: "ja",
      confidence: 0.95,
    });
    expect(clues.name).toBe("ネイティオ");
  });

  it("should_skip_stage_chrome_tokens", () => {
    const clues = reconcileClueName({
      name: "Wrongmon",
      rawText: ["たね", "ケーシィ", "HP 60"],
      confidence: 0.8,
    });
    expect(clues.name).toBe("ケーシィ");
  });
});

describe("inferPrintLanguage", () => {
  it("should_return_declared_supported_language", () => {
    expect(inferPrintLanguage({ printLanguage: "ja", name: "ネイティオ" })).toBe("ja");
    expect(inferPrintLanguage({ printLanguage: "zh-tw", name: "天然鳥" })).toBe("zh-tw");
    expect(inferPrintLanguage({ printLanguage: "en", name: "Charizard" })).toBe("en");
    expect(inferPrintLanguage({ printLanguage: "fr", name: "Dracaufeu" })).toBe("fr");
    expect(inferPrintLanguage({ printLanguage: "it", name: "Kingler" })).toBe("it");
  });

  it("should_fall_back_when_declared_language_is_unsupported", () => {
    // Unsupported code (not a TCGdex pool) → default "en"
    expect(inferPrintLanguage({ printLanguage: "ko", name: "Charizard" })).toBe("en");
    expect(inferPrintLanguage({ printLanguage: "xyz", name: "Charizard" })).toBe("en");
  });

  it("should_infer_from_script_when_no_declared_language", () => {
    expect(inferPrintLanguage({ name: "ネイティオ", rawText: ["079"] })).toBe("ja");
    expect(inferPrintLanguage({ name: "天然鳥" })).toBe("zh-tw");
    expect(inferPrintLanguage({ name: "Charizard" })).toBe("en");
  });
});
