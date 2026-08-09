/**
 * Pure helpers for split-exemplars.ts, extracted so unit tests can exercise the
 * stratified split logic without running the script's `main()` (which writes files).
 */

export type SplitFile = {
  version: 1;
  seed: number;
  heldOutPerTier: number;
  heldOut: string[];
  tuning: string[];
  perTier: Record<string, { tuning: string[]; heldOut: string[] }>;
};

export type SplittableCard = { file: string; condition: string };

// mulberry32 — small deterministic PRNG (no deps).
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Stratified split: held-out (per tier, up to `heldOutPerTier`) + the rest as tuning.
 * Deterministic for a given seed. Tiers are processed in sorted order; the rng
 * is shared across tiers so the full split is a pure function of (cards, seed).
 */
export function buildSplit(
  cards: SplittableCard[],
  seed: number,
  heldOutPerTier: number,
): SplitFile {
  const byTier = new Map<string, SplittableCard[]>();
  for (const c of cards) {
    const list = byTier.get(c.condition) ?? [];
    list.push(c);
    byTier.set(c.condition, list);
  }
  const rng = makeRng(seed);
  const perTier: SplitFile["perTier"] = {};
  const heldOut: string[] = [];
  const tuning: string[] = [];
  for (const tier of [...byTier.keys()].sort()) {
    const shuffled = shuffle(byTier.get(tier)!, rng);
    const n = Math.min(heldOutPerTier, shuffled.length);
    const ho = shuffled.slice(0, n).map((c) => c.file);
    const tu = shuffled.slice(n).map((c) => c.file);
    perTier[tier] = { tuning: tu, heldOut: ho };
    heldOut.push(...ho);
    tuning.push(...tu);
  }
  return { version: 1, seed, heldOutPerTier, heldOut, tuning, perTier };
}
