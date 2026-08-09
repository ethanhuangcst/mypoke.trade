/**
 * Unit tests for the split logic in split-exemplars.ts.
 *
 * The script reads the real manifest, so these tests exercise the pure helpers
 * (makeRng + shuffle + stratified split) by importing them. To keep the script
 * a runnable `main()`, the helpers are exported below via a shared module.
 */
import { describe, expect, it } from "vitest";
import { buildSplit } from "./split-helpers";

describe("split-exemplars", () => {
  it("should_split_10_per_tier_held_out_and_rest_tuning", () => {
    const cards: { file: string; condition: string }[] = [];
    for (let i = 1; i <= 40; i++) cards.push({ file: `NM-${i}.jpg`, condition: "NM" });
    for (let i = 1; i <= 30; i++) cards.push({ file: `LP-${i}.jpg`, condition: "LP" });
    const split = buildSplit(cards, 20260810, 10);
    expect(split.heldOut.length).toBe(20);
    expect(split.tuning.length).toBe(50);
    expect(split.perTier.NM.heldOut.length).toBe(10);
    expect(split.perTier.NM.tuning.length).toBe(30);
    expect(split.perTier.LP.heldOut.length).toBe(10);
    expect(split.perTier.LP.tuning.length).toBe(20);
  });

  it("should_be_deterministic_for_same_seed", () => {
    const cards = Array.from({ length: 25 }, (_, i) => ({
      file: `DMG-${String(i + 1).padStart(3, "0")}.jpg`,
      condition: "DMG",
    }));
    const a = buildSplit(cards, 42, 10);
    const b = buildSplit(cards, 42, 10);
    expect(b.heldOut).toEqual(a.heldOut);
    expect(b.tuning).toEqual(a.tuning);
  });

  it("should_differ_for_different_seed", () => {
    const cards = Array.from({ length: 25 }, (_, i) => ({
      file: `HP-${String(i + 1).padStart(3, "0")}.jpg`,
      condition: "HP",
    }));
    const a = buildSplit(cards, 42, 10);
    const b = buildSplit(cards, 99, 10);
    expect(b.heldOut).not.toEqual(a.heldOut);
  });

  it("should_keep_held_out_disjoint_from_tuning", () => {
    const cards = Array.from({ length: 30 }, (_, i) => ({
      file: `MP-${i + 1}.jpg`,
      condition: "MP",
    }));
    const split = buildSplit(cards, 7, 10);
    const ho = new Set(split.heldOut);
    for (const f of split.tuning) expect(ho.has(f)).toBe(false);
    expect(split.heldOut.length + split.tuning.length).toBe(30);
  });

  it("should_cap_held_out_when_tier_smaller_than_quota", () => {
    const cards = Array.from({ length: 8 }, (_, i) => ({
      file: `NM-${i + 1}.jpg`,
      condition: "NM",
    }));
    const split = buildSplit(cards, 1, 10);
    expect(split.perTier.NM.heldOut.length).toBe(8);
    expect(split.perTier.NM.tuning.length).toBe(0);
  });
});
