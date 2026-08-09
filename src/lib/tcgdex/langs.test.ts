import { describe, expect, it } from "vitest";
import {
  collatorLocaleForPrintLang,
  formatCardRef,
  isTcgdexPrintLang,
  langsForFilter,
  parseCardRef,
  parsePrintLangFilter,
} from "./langs";

describe("tcgdex print lang refs", () => {
  it("should_keep_english_ids_unprefixed", () => {
    expect(formatCardRef("en", "base1-58")).toBe("base1-58");
    expect(parseCardRef("base1-58")).toEqual({
      lang: "en",
      tcgdexId: "base1-58",
    });
  });

  it("should_prefix_non_english_ids_for_stable_refs", () => {
    expect(formatCardRef("zh-tw", "SVC-001")).toBe("zh-tw.SVC-001");
    expect(parseCardRef("zh-tw.SVC-001")).toEqual({
      lang: "zh-tw",
      tcgdexId: "SVC-001",
    });
    expect(formatCardRef("ja", "SV2D-017")).toBe("ja.SV2D-017");
    expect(parseCardRef("ja.SV2D-017")).toEqual({
      lang: "ja",
      tcgdexId: "SV2D-017",
    });
    expect(formatCardRef("fr", "base1-4")).toBe("fr.base1-4");
    expect(parseCardRef("fr.base1-4")).toEqual({
      lang: "fr",
      tcgdexId: "base1-4",
    });
    expect(formatCardRef("it", "xy4-14")).toBe("it.xy4-14");
    expect(parseCardRef("it.xy4-14")).toEqual({
      lang: "it",
      tcgdexId: "xy4-14",
    });
  });

  it("should_expand_all_to_every_supported_pool", () => {
    expect(langsForFilter("all")).toEqual([
      "en",
      "fr",
      "it",
      "de",
      "es",
      "pt",
      "zh-tw",
      "ja",
    ]);
    expect(langsForFilter("ja")).toEqual(["ja"]);
    expect(langsForFilter("fr")).toEqual(["fr"]);
    expect(parsePrintLangFilter("ja")).toBe("ja");
    expect(parsePrintLangFilter("fr")).toBe("fr");
    expect(parsePrintLangFilter("bogus")).toBe("en");
    expect(parsePrintLangFilter(null)).toBe("en");
  });

  it("should_detect_known_print_langs", () => {
    expect(isTcgdexPrintLang("en")).toBe(true);
    expect(isTcgdexPrintLang("zh-tw")).toBe(true);
    expect(isTcgdexPrintLang("ja")).toBe(true);
    expect(isTcgdexPrintLang("fr")).toBe(true);
    expect(isTcgdexPrintLang("it")).toBe(true);
    expect(isTcgdexPrintLang("de")).toBe(true);
    expect(isTcgdexPrintLang("ko")).toBe(false);
    expect(isTcgdexPrintLang("zh-cn")).toBe(false);
  });

  it("should_pick_collator_locale_for_print_filter", () => {
    expect(collatorLocaleForPrintLang("ja")).toBe("ja");
    expect(collatorLocaleForPrintLang("zh-tw")).toBe("zh-Hant");
    expect(collatorLocaleForPrintLang("all")).toBe("zh-Hant");
    expect(collatorLocaleForPrintLang("en")).toBe("en");
    expect(collatorLocaleForPrintLang("fr")).toBe("fr");
    expect(collatorLocaleForPrintLang("it")).toBe("it");
  });
});
