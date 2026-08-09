# ADR-021: Structural-damage scan + tightened HP/DMG boundary for `suggest_condition`

## Status

Accepted

## Context

`suggest_condition` (AGT-COND-001/002) uses a Qwen VL model to grade a collector's card photo into one of five TCGplayer tiers (NM/LP/MP/HP/DMG). With few-shot visual exemplars (ADR-019) the model still under-graded heavy-wear cards:

- DMG-001 (French Dracaufeu, gold DMG) was graded **MP** — the model reported only "holofoil scratches, edge whitening, minor corner softening" and **missed the major crease and peeling/layer separation** that make the card DMG.
- HP cards (HP-001/002) read as MP; DMG-002 read as MP.

The text rubric already said "crease → DMG", but the model did not attend to structural damage — surface scratches dominated its impression. A user reported this as a bug: a clearly DMG card was suggested as MP.

Investigation:
- The user photo is resized to long-edge 1024px (q85) — creases are visible at that resolution, so resize is not the cause.
- `qwen-vl-max` (stronger model) produced the **same** reads as `qwen-vl-plus` at higher cost — the perceptual deficit is not model-tier-specific.
- A forced checklist rationale ("Crease: yes/no. Peeling/delamination: yes/no. …") made the model explicitly say "Peeling/delamination: no" for DMG-001 (it cannot perceive the delamination) and **regressed** MP-001 to LP (over-conservative). Reverted.

## Decision

Two prompt changes in `src/prompts/task-suggest-condition.md`, plus wiring the unified 200-card exemplar pack:

1. **Structural-damage scan**: before grading, the model must explicitly scan for crease, layer separation/delamination, peeling/frayed corners, heavy staining, and structural compromise. Any of those (except a single light crease) → DMG; surface-only wear caps at MP.
2. **Tightened HP/DMG boundary**: HP allows heavy whitening/chipping, rounded frayed corners, scratches, and **one** crease — but **no** peeling/delamination/layer separation. The moment peeling foil, a delaminating corner, or layer separation is visible → DMG. If the rationale says "structural integrity compromised", the grade must be DMG.
3. **Unified exemplar pack**: point `GRADING_EXEMPLARS_DIR` at `test-cards/exemplars` (the merged 224-card pack) and raise `GRADING_EXEMPLARS_PER_GRADE` default to 2 (two reference photos per grade, 10 images/call). p95 ~2.6s with cached 512px thumbnails — acceptable.

## Rationale

- The scan forces the model to actively look for structural defects instead of stopping at surface wear. It moved DMG-001 from MP (missed crease) to HP (now perceives the crease) — a real improvement.
- The HP/DMG rule addresses the specific contradiction observed (rationale said "structural integrity compromised" but grade was HP).
- The unified pack supersedes `test-cards/grading/` as the exemplar source (single source of truth); per_grade=2 gives more calibration at acceptable latency.

## Consequences

- **Positive:** `smoke:grading` improved 8/10 (80%) → 9/10 (90%); DMG-001 now a hit via neighbor tolerance (HP). p95 dropped to ~2.6s (cached thumbnails).
- **Known limitation (unchanged):** the VL model (plus and max) **cannot reliably perceive delamination/layer separation/peeling corners** from a single front photo. DMG-001 reads HP (sees the crease, not the delamination); DMG-002 still reads MP. DMG therefore remains the weakest tier. This is a perceptual limit, not a prompt defect — pushing the prompt harder (forced checklist) over-grades conservatively and regresses MP→LP, so it was reverted.
- **Mitigation:** the UI lets the collector override the suggested grade; the disclaimer states the suggestion is non-official. DMG/HP cards that the model under-grades should be manually corrected by the collector.
- **Future:** if DMG accuracy is required (not just usability), options include requesting the card back photo (where back whitening/layer separation is more visible), or a specialised grading model — out of scope for M09.
