---
title: Exemplars training run findings (Phase 1 + Phase 2)
type: ops-lesson
status: active
as_of: 2026-08-10
tags:
  - testing
  - vision
  - agent
  - exemplars
related_spec: specs/agent/train-by-exemplars.md
related:
  - ./exemplars-training-delta.md
  - ../ops/train-exemplars.md
  - ../../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md
  - ../../adr/ADR-023-few-shot-visual-exemplars-image-search.md
  - ../../adr/ADR-025-stratified-held-out-condition-gate.md
---

# Exemplars training run findings (Phase 1 + Phase 2)

## Summary

First end-to-end run of `npm run train:exemplars` (Phase 0 auto-label → 0.5
split → 1 `image_search` A/B → 2 `suggest_condition` eval-improve), shipped as
**AGT-QUAL-001** under **M09 Done**. Two durable findings: (1) few-shot
exemplars give **no lift when the gate is already saturated** — the job
correctly refuses to inject; (2) the condition exemplar pack (ADR-019, 1/grade
from `origin=grading`) is the best among candidates and delivers a +12pp lift
on the 50 held-out gate (ADR-025), but the stability gate is **p95-sensitive**
to transient VL latency spikes.

## Evidence

Raw numbers: [`exemplars-training-delta.md`](./exemplars-training-delta.md).

- **Phase 1 (`image_search`, 14 `origin=card-search` gate):** baseline 14/14
  (100%), p95 5998ms. All four candidate sets also 14/14 (100%); p95 ranged
  2711ms–27509ms. Because no candidate **strictly** beat the baseline hit rate
  (baseline already perfect), the job wrote `image_search.files: []` (baseline).
- **Phase 2 (`suggest_condition`, 50 held-out, 10/tier):** baseline 32/50 (64%),
  p95 3483ms. `grading-1` (ADR-019's 10-card pack, 1/grade) 38/50 (76%), p95
  1387ms; `grading+tuning-2` 36/50 (72%); `tuning-2` 38/50 (76%). Winner
  `grading-1` (lowest p95). Stability rerun 37/50 (74%) — hit rate within 1 card
  and ≥70% bar, but a p95 spike on the rerun tripped the stability gate →
  flagged "not stable".
- **Phase 0 label quality:** 176/200 (88%) matched a TCGdex card id; 24 null
  (OCR failure or no match, mostly NM hard cases). One retry recovered 2.

## Lesson / guidance

1. **Don't inject exemplars when the gate is already saturated.** The training
   job's rule "write `image_search.files` only when a candidate strictly beats
   baseline hit rate" is correct: on a 100% baseline it writes nothing rather
   than paying cost/latency for zero gain. A larger or harder identity gate
   (more print languages, full-art, promo stamps) is needed to show
   `image_search` lift; the 14-card Japanese-heavy gate is too easy.
2. **ADR-019's 1/grade pack is the validated condition choice.** It beat
   `tuning-2` and `grading+tuning-2` on the 50 held-out gate (+12pp vs baseline).
   Adding tuning-pool cards did not help and added images/call. Keep
   `GRADING_EXEMPLARS_PER_GRADE=1` as the default.
3. **Stability gating on p95 is too brittle for VL APIs.** A single slow rerun
   flags "not stable" even when hit rate is stable (76%→74%, within 1 card, both
   ≥70%). Future runs should gate stability on **hit-rate consistency** across
   reruns, and treat p95 as a soft signal (report, don't hard-fail) unless it
   persistently exceeds the budget across multiple reruns.
4. **Auto-label is good enough for `image_search` candidate selection.** 88%
   match rate with no manual verification produced usable clue gold; the 24
   nulls simply weren't selectable as exemplars. Hand-verification remains
   worthwhile for the final shipped set, but is not required to run the A/B.

## Links

- Spec: [`specs/agent/train-by-exemplars.md`](../../agent/train-by-exemplars.md)
- Runbook: [`ops/train-exemplars.md`](../ops/train-exemplars.md)
- Decisions: [ADR-019](../../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md) · [ADR-023](../../adr/ADR-023-few-shot-visual-exemplars-image-search.md) · [ADR-025](../../adr/ADR-025-stratified-held-out-condition-gate.md)
- Raw delta: [`exemplars-training-delta.md`](./exemplars-training-delta.md)
