import { z } from "zod";

/** Stable product codes (APP-COND-001 / agent CONDITION_CODES). */
export const CONDITION_CODES = ["NM", "LP", "MP", "HP", "DMG"] as const;

export type ConditionCode = (typeof CONDITION_CODES)[number];

export const conditionCodeSchema = z.enum(CONDITION_CODES);

export const CONDITION_LABEL_KEYS: Record<
  ConditionCode,
  { labelKey: string; hintKey: string }
> = {
  NM: { labelKey: "condition.nm", hintKey: "condition.nmHint" },
  LP: { labelKey: "condition.lp", hintKey: "condition.lpHint" },
  MP: { labelKey: "condition.mp", hintKey: "condition.mpHint" },
  HP: { labelKey: "condition.hp", hintKey: "condition.hpHint" },
  DMG: { labelKey: "condition.dmg", hintKey: "condition.dmgHint" },
};

export function isConditionCode(value: string): value is ConditionCode {
  return (CONDITION_CODES as readonly string[]).includes(value);
}
