import { describe, expect, it } from "vitest";
import {
  filtersFromClues,
  normalizeRarityHint,
  normalizeSetHint,
  parseCollectorNumber,
  queryFromClues,
} from "./image-recognize-session";

describe("image recognize session helpers", () => {
  it("should_join_name_and_localId_with_space", () => {
    expect(
      queryFromClues({
        name: "ネイティオ",
        localId: "079/190",
        confidence: 0.9,
      }),
    ).toBe("ネイティオ 079");
  });

  it("should_map_set_rarity_and_printLang_from_clues", () => {
    expect(
      filtersFromClues({
        name: "ネイティオ",
        setHint: "SV4a",
        rarityHint: "Rare",
        printLanguage: "ja",
        confidence: 0.9,
      }),
    ).toEqual({
      set: "SV4a",
      rarity: "Rare",
      printLang: "ja",
    });
  });

  it("should_normalize_rarity_aliases", () => {
    expect(normalizeRarityHint("rare holo")).toBe("Rare Holo");
    expect(normalizeRarityHint("不明")).toBe("all");
    expect(normalizeRarityHint("C")).toBe("Common");
    expect(normalizeRarityHint("u")).toBe("Uncommon");
    expect(normalizeRarityHint("None")).toBe("all");
    expect(normalizeRarityHint("レアリティ")).toBe("all");
  });

  it("should_parse_collector_total_from_localId", () => {
    expect(parseCollectorNumber("041/063")).toEqual({
      localId: "041",
      setTotal: 63,
    });
  });

  it("should_correct_SV1S_to_M1S_when_set_total_is_63", () => {
    expect(normalizeSetHint("SV1S", { setTotal: 63 })).toBe("M1S");
    expect(normalizeSetHint("sv1S", { localIdRaw: "041/063" })).toBe("M1S");
    expect(
      filtersFromClues({
        name: "キルリア",
        localId: "041/063",
        setHint: "SV1S",
        rarityHint: "C",
        printLanguage: "ja",
        confidence: 0.9,
      }),
    ).toEqual({
      set: "M1S",
      rarity: "Common",
      printLang: "ja",
    });
  });

  it("should_use_rawText_collector_line_for_set_correction", () => {
    expect(
      filtersFromClues({
        name: "ボチ",
        localId: "047",
        setHint: "SV1S",
        rarityHint: "C",
        printLanguage: "ja",
        rawText: ["ボチ", "047/063 C"],
        confidence: 0.9,
      }).set,
    ).toBe("M1S");
  });
});
