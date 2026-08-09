import { describe, expect, it } from "vitest";
import { trainerInitial } from "./display";

describe("trainerInitial", () => {
  it("should_use_first_grapheme_uppercased", () => {
    expect(trainerInitial("ash")).toBe("A");
    expect(trainerInitial("小明")).toBe("小");
  });

  it("should_fallback_when_empty", () => {
    expect(trainerInitial("   ")).toBe("?");
  });
});
