import { describe, expect, it } from "vitest";
import { formatCardDisplayName } from "./format-card-display-name";

describe("formatCardDisplayName", () => {
  it("should_compose_print_name_slash_translation_when_translated_differs", () => {
    expect(formatCardDisplayName("Surskit", "溜溜糖球")).toBe(
      "Surskit/溜溜糖球",
    );
  });

  it("should_compose_english_print_with_japanese_translation", () => {
    expect(formatCardDisplayName("Surskit", "アメタマ")).toBe(
      "Surskit/アメタマ",
    );
  });

  it("should_return_print_name_when_translation_missing", () => {
    expect(formatCardDisplayName("Surskit", undefined)).toBe("Surskit");
    expect(formatCardDisplayName("Surskit", null)).toBe("Surskit");
    expect(formatCardDisplayName("Surskit", "")).toBe("Surskit");
  });

  it("should_return_print_name_when_translation_equals_print", () => {
    expect(formatCardDisplayName("Surskit", "Surskit")).toBe("Surskit");
  });

  it("should_keep_suffix_on_both_sides_when_present", () => {
    expect(formatCardDisplayName("Charizard ex", "喷火龙 ex")).toBe(
      "Charizard ex/喷火龙 ex",
    );
  });
});
