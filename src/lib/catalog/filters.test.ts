import { describe, expect, it } from "vitest";
import {
  DEFAULT_FILTERS,
  filtersToSearchParams,
  parseFiltersFromSearchParams,
} from "./filters";

describe("catalog filters", () => {
  it("should_default_print_language_to_en", () => {
    expect(DEFAULT_FILTERS.printLang).toBe("en");
  });

  it("should_omit_all_set_and_rarity_from_query", () => {
    const sp = filtersToSearchParams(DEFAULT_FILTERS, { page: "1" });
    expect(sp.get("set")).toBeNull();
    expect(sp.get("rarity")).toBeNull();
    expect(sp.get("printLang")).toBe("en");
    expect(sp.get("page")).toBe("1");
  });

  it("should_parse_filters_from_search_params", () => {
    const sp = new URLSearchParams("set=base1&rarity=Rare&printLang=all");
    expect(parseFiltersFromSearchParams(sp)).toEqual({
      set: "base1",
      rarity: "Rare",
      printLang: "all",
    });
  });

  it("should_parse_zh_tw_and_ja_print_language", () => {
    expect(
      parseFiltersFromSearchParams(new URLSearchParams("printLang=zh-tw"))
        .printLang,
    ).toBe("zh-tw");
    expect(
      parseFiltersFromSearchParams(new URLSearchParams("printLang=ja"))
        .printLang,
    ).toBe("ja");
  });
});
