import { describe, expect, it } from "vitest";
import { sumOfficialUsd, sumValuations } from "./total";

describe("sumOfficialUsd", () => {
  it("should_sum_finite_amounts_and_skip_missing", () => {
    expect(sumOfficialUsd([10, null, 2.5, undefined])).toEqual({
      total: 12.5,
      counted: 2,
      skipped: 2,
    });
  });

  it("should_return_zero_when_empty", () => {
    expect(sumOfficialUsd([])).toEqual({
      total: 0,
      counted: 0,
      skipped: 0,
    });
  });
});

describe("sumValuations", () => {
  it("should_sum_ok_valuations_and_skip_missing_or_non_ok", () => {
    expect(
      sumValuations([
        { amountUsd: 10, status: "ok" },
        undefined,
        { amountUsd: 2.5, status: "ok" },
        { amountUsd: 99, status: "unavailable" },
      ]),
    ).toEqual({ total: 12.5, counted: 2, skipped: 2 });
  });

  it("should_return_zero_when_empty", () => {
    expect(sumValuations([])).toEqual({
      total: 0,
      counted: 0,
      skipped: 0,
    });
  });
});

