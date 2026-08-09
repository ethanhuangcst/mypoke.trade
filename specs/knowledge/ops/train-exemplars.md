---
title: Offline train:exemplars runbook (AGT-QUAL-001)
type: ops-lesson
status: active
as_of: 2026-08-10
tags:
  - agent
  - ops
  - exemplars
  - m09
related_spec: specs/agent/train-by-exemplars.md
related:
  - ../../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md
  - ../../adr/ADR-023-few-shot-visual-exemplars-image-search.md
  - ../../adr/ADR-025-stratified-held-out-condition-gate.md
  - ../testing/exemplars-training-findings.md
  - ../testing/exemplars-training-delta.md
---

# Offline train:exemplars runbook (AGT-QUAL-001)

## Summary

Re-run the offline exemplar training job when the exemplar pack, prompts, or
VL model change. Never from the UI. Production only loads
`selected-exemplars.json`.

## Prerequisites

- `.env` / `.env.local`: `QWEN_API_KEY`, `QWEN_BASE_URL`, `QWEN_VL_MODEL`,
  `TCGDEX_BASE_URL`
- `test-cards/exemplars/manifest.json` present (224 photos)
- Optional concurrency: `LABEL_CONCURRENCY`, `TRAIN_CONCURRENCY` (default 4)

## Commands (order)

```bash
# Phase 0 — clue gold for origin=exemplars (idempotent; retries nulls)
npm run label:clue-gold

# Phase 0.5 — stratified 150 tune / 50 held-out (seed-fixed)
npm run split:exemplars

# Phase 1 + 2 — A/B image_search (14 gate) + suggest_condition (50 held-out)
npm run train:exemplars
```

Outputs:

| File | Role |
| --- | --- |
| `test-cards/exemplars/exemplars-clue-gold.json` | Auto VL+TCGdex clue gold |
| `test-cards/exemplars/exemplars-split.json` | 150/50 split (ADR-025) |
| `test-cards/exemplars/selected-exemplars.json` | Production loader config |
| `specs/knowledge/testing/exemplars-training-delta.md` | Measured delta report |

## Opt-in smokes (after train)

```bash
npm run smoke:m08          # identity gate (14)
npm run smoke:m09          # condition gate (50 held-out)
npm run smoke:grading      # origin=grading leave-one-out
npm run smoke:exemplars    # 150 tuning leave-one-out (signal only)
```

## Lesson / guidance

- Re-run after: new exemplars in the pack, prompt/rubric edits, VL model swap,
  or gold/split schema changes.
- Do **not** promote `image_search.files` when the 14-gate is already saturated
  (first run: 100% baseline → empty files).
- Prefer hit-rate stability over a single p95 sample when judging “stable”
  (see findings).
- Config absent or empty section → loaders degrade to baseline; safe for
  production without the pack.

## Links

- Plan: [`specs/agent/train-by-exemplars.md`](../../agent/train-by-exemplars.md)
- Findings: [`testing/exemplars-training-findings.md`](../testing/exemplars-training-findings.md)
- Pack: [`testing/test-cards-pack.md`](../testing/test-cards-pack.md)
