import { describe, expect, it } from "vitest";
import { filterEnrichedCopies } from "./filter-copies";

describe("filterEnrichedCopies", () => {
  it("should_keep_unenriched_when_no_filters", () => {
    const items = [{ id: "1", card: null }];
    expect(
      filterEnrichedCopies(items, { printFilter: "all" }),
    ).toHaveLength(1);
  });

  it("should_drop_unenriched_when_set_filter_active", () => {
    const items = [{ id: "1", card: null }];
    expect(
      filterEnrichedCopies(items, { set: "base1", printFilter: "all" }),
    ).toHaveLength(0);
  });

  it("should_drop_unenriched_when_rarity_or_print_filter_active", () => {
    expect(
      filterEnrichedCopies([{ card: null }], {
        rarity: "Common",
        printFilter: "all",
      }),
    ).toHaveLength(0);
    expect(
      filterEnrichedCopies([{ card: null }], { printFilter: "en" }),
    ).toHaveLength(0);
  });

  it("should_filter_by_set_rarity_and_print_lang", () => {
    const items = [
      {
        id: "a",
        card: {
          setId: "base1",
          rarity: "Rare Holo",
          printLanguage: "en",
        },
      },
      {
        id: "b",
        card: {
          setId: "sv2",
          rarity: "Common",
          printLanguage: "ja",
        },
      },
    ];
    expect(
      filterEnrichedCopies(items, {
        set: "base1",
        rarity: "Rare Holo",
        printFilter: "en",
      }).map((i) => i.id),
    ).toEqual(["a"]);
  });

  it("should_reject_wrong_print_language", () => {
    const items = [
      {
        card: { setId: "base1", rarity: "Common", printLanguage: "en" },
      },
    ];
    expect(
      filterEnrichedCopies(items, { printFilter: "ja" }),
    ).toHaveLength(0);
  });
});
