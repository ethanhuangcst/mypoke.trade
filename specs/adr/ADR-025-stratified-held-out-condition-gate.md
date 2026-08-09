# ADR-025: Stratified 150/50 held-out as `suggest_condition` generalization gate

## Status

Accepted

## Context

M09 `suggest_condition` needs an honest generalization measure for few-shot
exemplar selection (AGT-QUAL-001 / [`train-by-exemplars.md`](../agent/train-by-exemplars.md)).
The historical Condition smoke (`smoke:m09`) ran against
`condition-gold.json` — the 14 `origin=card-search` project-owned photos.
Those 14 cards are **condition-monotone** (11 LP + 3 NM, no MP/HP/DMG), so
they cannot gate tier-spanning grading quality. The 200 `origin=exemplars`
pool is large enough to both train and hold out, but using the full pool as
both exemplar candidates and gate leaks eval into selection.

Alternatives considered:

1. **Keep `smoke:m09` on the 14 cards** — cheap continuity, but not a real
   condition gate (LP/NM only).
2. **Stratified 150 tune / 50 held-out (10/tier)** — seed-fixed split of the
   200; held-out never used as exemplars; 150 leave-one-out is a tuning signal
   only. ("方式1" in the training plan.)
3. **Full-pool leave-one-out as the ship gate** — no held-out; overfits
   selection to the same photos used as candidates.
4. **External new photo set as gate** — best honesty, but no labeled
   tier-spanning set was available at ship time.

## Decision

Use a **deterministic stratified split** of the 200 `origin=exemplars` cards
into a **150-card tuning pool** (weighted by tier availability) and a
**50-card held-out set** (exactly 10 per tier, seed-fixed), written to
`test-cards/exemplars/exemplars-split.json`.

- The **50 held-out** is the only `suggest_condition` generalization gate —
  `smoke:m09` is repointed to it (neighbor tolerance still applies per
  ADR-017). Held-out files are never few-shot exemplars.
- The **150 tuning pool** leave-one-out (`smoke:exemplars`) is a tuning
  signal only, not a ship gate.
- The **14 `origin=card-search`** cards remain the **`image_search` identity
  gate only** (`smoke:m08` / `gold.json`). `condition-gold.json` becomes a
  legacy LP/NM-only fallback when `exemplars-split.json` is absent.
- The offline job (`npm run split:exemplars` · `train:exemplars`) owns the
  split and selection; production loaders only read
  `selected-exemplars.json`.

## Rationale

Option 2 (150/50) is the only approach that is both **tier-spanning** and
**leakage-safe** with the assets on hand. Option 1 would green-light condition
exemplars on a monotone set. Option 3 collapses train and test. Option 4 is
deferred until a separate labeled gate pack exists.

## Consequences

- **Positive:** `smoke:m09` measures real cross-tier generalisation; training
  cannot memorize the gate; split is reproducible (`SPLIT_SEED`).
- **Negative:** 50 cards is still small per tier (n=10); VL non-determinism
  makes single-run rates noisy — require stability across reruns (hit-rate
  consistency; see [`exemplars-training-findings.md`](../knowledge/testing/exemplars-training-findings.md)).
- **Contract change:** callers of `smoke:m09` must expect the 50 held-out
  path; docs and `test-strategy.md` §7.6 updated accordingly.
- **Follow-up:** if the 50-gate proves too small to detect overfit, raise
  held-out size (e.g. 60/140) via a new split version — do not silently reuse
  held-out as exemplars.

## Date

2026-08-10
