import { describe, expect, it } from "vitest";
import {
  CONDITION_CODES,
  CONDITION_LABEL_KEYS,
  conditionCodeSchema,
  isConditionCode,
} from "./conditions";

describe("condition codes", () => {
  it("should_expose_exactly_five_grades", () => {
    expect(CONDITION_CODES).toEqual(["NM", "LP", "MP", "HP", "DMG"]);
  });

  it("should_parse_valid_condition_codes", () => {
    expect(conditionCodeSchema.parse("NM")).toBe("NM");
    expect(conditionCodeSchema.safeParse("near_mint").success).toBe(false);
  });

  it("should_map_each_code_to_i18n_keys", () => {
    for (const code of CONDITION_CODES) {
      expect(CONDITION_LABEL_KEYS[code].labelKey).toMatch(/^condition\./);
      expect(isConditionCode(code)).toBe(true);
    }
  });
});
