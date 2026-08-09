---
title: test-cards photo pack
type: ops-lesson
status: active
as_of: 2026-08-10
tags:
  - testing
  - vision
  - fixtures
  - exemplars
related_spec: specs/test-strategy.md
related:
  - ../../test-cards/README.md
  - ../../test-cards/gold.json
  - ../../test-cards/condition-gold.json
  - ../../test-cards/exemplars/manifest.json
  - ../../test-cards/exemplars/exemplars-split.json
  - ../../test-cards/exemplars/selected-exemplars.json
  - ../../adr/ADR-012-image-search-print-pool.md
  - ../../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md
  - ../../adr/ADR-023-few-shot-visual-exemplars-image-search.md
  - ../../adr/ADR-025-stratified-held-out-condition-gate.md
  - ./exemplars-training-findings.md
  - ../ops/train-exemplars.md
---

# test-cards photo pack

## Summary

All real Pokémon card photos for opt-in Live testing live under
`test-cards/exemplars/`, named `{CONDITION}-{nnn}.jpg` (224 total). The
`origin` field in `exemplars/manifest.json` records each card's source.
Default CI stays on stub `image_ref`.

| origin | count | Role |
| --- | --- | --- |
| `card-search` | 14 | Project-owned Japanese SV photos. **`image_search` identity gate** (`gold.json` / `smoke:m08`) only — condition is LP/NM monotone, not a condition gate. |
| `grading` | 10 | Hand-verified TCGrader samples (2/tier). Default few-shot fallback when `selected-exemplars.json` is absent (ADR-019); `smoke:grading` leave-one-out. |
| `exemplars` | 200 | TCGrader pool (≤1024px), weighted by availability. Stratified **150 tune / 50 held-out** (ADR-025). |

## Training / config artifacts

| File | Role |
| --- | --- |
| `exemplars-clue-gold.json` | Phase 0 auto clue gold for the 200 (VL OCR + TCGdex; ~88% matched) |
| `exemplars-split.json` | 150 tuning + 50 held-out (10/tier, seed-fixed) |
| `selected-exemplars.json` | Written by `train:exemplars`; read by production loaders |

## Gold schemas

**Identity (`gold.json`, 14 card-search):** `file`, `printLanguage`,
`expectedName`, `expectedLocalId`, `expectedSetHint`, `acceptableCardIds`,
`smokeCore`.

**Condition legacy (`condition-gold.json`, 14):** fallback when split absent;
LP/NM only. Prefer the 50 held-out for `smoke:m09`.

## Pass criteria

| Smoke | Set | Bar |
| --- | --- | --- |
| `smoke:m08` | 14 identity | ≥70% hit; core 100%; P95 ≤20s |
| `smoke:m09` | 50 held-out (10/tier) | ≥70% hit (neighbor OK); P95 ≤20s |
| `smoke:grading` | 10 grading LOO | ≥70%; P95 ≤25s |
| `smoke:exemplars` | 150 tuning LOO | ≥70% tuning signal; not a ship gate |

## Lesson / guidance

- Point M08 at `gold.json`; point M09 condition gate at the **50 held-out**
  (ADR-025), not the 14.
- Production injects only `selected-exemplars.json` (AGT-QUAL-001); absent →
  baseline / `origin=grading` fallback.
- Do not load these binaries in PR Vitest/Playwright by default.
- Re-run training: [`ops/train-exemplars.md`](../ops/train-exemplars.md).

## Links

- Inventory: [`test-cards/README.md`](../../../test-cards/README.md)
- Strategy: [`test-strategy.md`](../../test-strategy.md) §7.5.1 / §7.6
- Plan: [`agent/train-by-exemplars.md`](../../agent/train-by-exemplars.md)
- Findings: [`exemplars-training-findings.md`](./exemplars-training-findings.md)
