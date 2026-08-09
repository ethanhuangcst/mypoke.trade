import { describe, expect, it } from "vitest";
import {
  isLocalIdToken,
  parseSearchQuery,
  splitSearchTokens,
} from "./parse-search-query";

describe("parseSearchQuery", () => {
  it("should_split_on_spaces_and_plus", () => {
    expect(splitSearchTokens("ネイティオ 079")).toEqual(["ネイティオ", "079"]);
    expect(splitSearchTokens("ネイティオ+079")).toEqual(["ネイティオ", "079"]);
    expect(splitSearchTokens("Pikachu + 25")).toEqual(["Pikachu", "25"]);
  });

  it("should_classify_name_and_localId", () => {
    expect(parseSearchQuery("ネイティオ 079")).toEqual({
      name: "ネイティオ",
      localId: "079",
      tokens: ["ネイティオ", "079"],
    });
    expect(parseSearchQuery("Charizard+4")).toEqual({
      name: "Charizard",
      localId: "4",
      tokens: ["Charizard", "4"],
    });
  });

  it("should_keep_single_name_token", () => {
    expect(parseSearchQuery("皮卡丘")).toEqual({
      name: "皮卡丘",
      localId: undefined,
      tokens: ["皮卡丘"],
    });
  });

  it("should_keep_single_localId_token", () => {
    expect(parseSearchQuery("079")).toEqual({
      name: "",
      localId: "079",
      tokens: ["079"],
    });
    expect(isLocalIdToken("SWSH066")).toBe(true);
  });

  it("should_join_multi_word_names", () => {
    expect(parseSearchQuery("Dark Charizard 4")).toEqual({
      name: "Dark Charizard",
      localId: "4",
      tokens: ["Dark", "Charizard", "4"],
    });
  });
});
