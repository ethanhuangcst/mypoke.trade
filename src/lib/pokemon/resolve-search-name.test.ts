import { describe, expect, it } from "vitest";
import {
  needsLocalizedNameResolution,
  resolveSearchName,
  resolveSearchNameForLang,
} from "./resolve-search-name";

describe("resolveSearchName", () => {
  it("should_map_chinese_pikachu_to_english_when_searching_en_pool", () => {
    expect(resolveSearchName("皮卡丘")).toBe("Pikachu");
    expect(resolveSearchNameForLang("皮卡丘", "en")).toBe("Pikachu");
  });

  it("should_keep_chinese_when_searching_zh_tw_pool", () => {
    expect(resolveSearchNameForLang("皮卡丘", "zh-tw")).toBe("皮卡丘");
  });

  it("should_map_english_to_traditional_chinese_when_searching_zh_tw_pool", () => {
    expect(resolveSearchNameForLang("Pikachu", "zh-tw")).toBe("皮卡丘");
    expect(resolveSearchNameForLang("Squirtle", "zh-tw")).toBe("傑尼龜");
  });

  it("should_keep_japanese_when_searching_ja_pool", () => {
    expect(resolveSearchNameForLang("ピカチュウ", "ja")).toBe("ピカチュウ");
  });

  it("should_map_chinese_and_english_to_japanese_when_searching_ja_pool", () => {
    expect(resolveSearchNameForLang("皮卡丘", "ja")).toBe("ピカチュウ");
    expect(resolveSearchNameForLang("Pikachu", "ja")).toBe("ピカチュウ");
  });

  it("should_map_japanese_to_chinese_when_searching_zh_tw_pool", () => {
    expect(resolveSearchNameForLang("ピカチュウ", "zh-tw")).toBe("皮卡丘");
  });

  it("should_map_japanese_pikachu_to_english_when_searching_en_pool", () => {
    expect(resolveSearchName("ピカチュウ")).toBe("Pikachu");
  });

  it("should_map_chinese_charizard_to_english_when_searching", () => {
    expect(resolveSearchName("喷火龙")).toBe("Charizard");
  });

  it("should_pass_through_english_names_unchanged_for_en_pool", () => {
    expect(resolveSearchName("Pikachu")).toBe("Pikachu");
    expect(resolveSearchName("charizard")).toBe("charizard");
  });

  it("should_map_chinese_name_with_tcg_suffix_when_present", () => {
    expect(resolveSearchName("皮卡丘ex")).toBe("Pikachu ex");
    expect(resolveSearchName("皮卡丘 V")).toBe("Pikachu V");
  });

  it("should_detect_localized_script_for_resolution", () => {
    expect(needsLocalizedNameResolution("皮卡丘")).toBe(true);
    expect(needsLocalizedNameResolution("ピカチュウ")).toBe(true);
    expect(needsLocalizedNameResolution("Pikachu")).toBe(false);
  });

  it("should_map_english_suffix_forms_for_zh_tw_and_ja", () => {
    expect(resolveSearchNameForLang("Pikachu ex", "zh-tw")).toBe("皮卡丘 ex");
    expect(resolveSearchNameForLang("pikachu", "ja")).toBe("ピカチュウ");
  });

  it("should_pass_through_unknown_localized_token", () => {
    expect(resolveSearchNameForLang("未知卡名xyz", "en")).toBe("未知卡名xyz");
  });

  it("should_trim_empty_query", () => {
    expect(resolveSearchNameForLang("   ", "en")).toBe("");
  });
});
