/** Sum official USD amounts; skip null/undefined (excluded from total). */
export function sumOfficialUsd(
  amounts: Array<number | null | undefined>,
): { total: number; counted: number; skipped: number } {
  let total = 0;
  let counted = 0;
  let skipped = 0;
  for (const amount of amounts) {
    if (typeof amount === "number" && Number.isFinite(amount)) {
      total += amount;
      counted += 1;
    } else {
      skipped += 1;
    }
  }
  return { total, counted, skipped };
}

/** Sum persisted AI valuation USD amounts; skip copies without a usable
 * valuation (excluded from total but still listed). */
export function sumValuations(
  valuations: Array<{ amountUsd: number; status: string } | undefined>,
): { total: number; counted: number; skipped: number } {
  let total = 0;
  let counted = 0;
  let skipped = 0;
  for (const valuation of valuations) {
    if (
      valuation &&
      valuation.status === "ok" &&
      Number.isFinite(valuation.amountUsd)
    ) {
      total += valuation.amountUsd;
      counted += 1;
    } else {
      skipped += 1;
    }
  }
  return { total, counted, skipped };
}

