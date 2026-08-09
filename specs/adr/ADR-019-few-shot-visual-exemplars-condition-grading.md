# ADR-019: Few-shot visual exemplars for `suggest_condition` grading

## Status

Accepted

## Context

`suggest_condition` (AGT-COND-001) uses a VL model to suggest a TCGplayer-tier
condition grade (NM/LP/MP/HP/DMG) from a collector's custom card photo. The text
rubric alone left the model's grading unstable, especially at adjacent-tier
boundaries (NM↔LP, MP↔HP, HP↔DMG).

A pack of ten real graded photos (the `origin=grading` cards in
`test-cards/exemplars/`, two per tier, sourced from TCGrader with per-card
visible-condition notes) became available. True fine-tuning of the VL model
is out of scope (we consume Qwen via API), so the question was how to use
these photos to improve grading without training.

Alternatives considered:
- **Fine-tune the VL model** — heavy, requires GPU + training pipeline, not in
  scope for an MVP consuming a third-party API.
- **RAG retrieval of similar exemplars** — overkill for 10 photos; a vector
  store adds infrastructure for no gain at this scale.
- **Text-only rubric enrichment** — cheap but loses the visual calibration that
  real photos provide.
- **Few-shot visual exemplars in the prompt** — inject one labeled reference
  photo per grade as alternating user/assistant turns before the user's photo.
  Cheap, no new infra, directly calibrates the model.

## Decision

Inject real graded photos as **few-shot visual exemplars** in the
`suggest_condition` prompt. Selection is driven by a versioned config,
`test-cards/exemplars/selected-exemplars.json`, written by an offline background
training job (`npm run train:exemplars`, see `specs/agent/train-by-exemplars.md`)
and read by `apps/agent/src/grading-exemplars.ts`.

The exemplar pool is 200 TCGrader-downloaded photos (`origin=exemplars` in
`exemplars/manifest.json`, filename `{CONDITION}-{nnn}.jpg`, weighted by
availability across NM/LP/MP/HP/DMG). `npm run split:exemplars` deterministically
stratifies them into a **150-card tuning pool** (weighted by tier) and a
**50-card held-out set** (exactly 10 per tier, seed-fixed) recorded in
`exemplars-split.json`. The training job searches per-grade exemplar
combinations on the tuning pool (leave-one-out) and measures the held-out set
as the generalisation gate; it writes the winning per-grade file list to
`selected-exemplars.suggest_condition.perGrade`.

`grading-exemplars.ts` reads `selected-exemplars.json` first (respecting
`GRADING_EXEMPLARS_PER_GRADE`, max 2, and `exclude_exemplar_file` for
leave-one-out); if the config is absent it falls back to the original
`origin === "grading"` 10-card pack. Each chosen photo is resized to a 512px
JPEG thumbnail and the data URLs are cached in memory.
`runSuggestCondition` prepends them as alternating `user: <photo> + "What
condition?"` / `assistant: <grade>. <note>` turns before the final user photo.

The **50 held-out cards** (`exemplars-split.json`, 10/tier) are the
`suggest_condition` generalisation gate — they are never used as exemplars, so
`smoke:m09` measures generalisation, not memorisation. `smoke:grading`
evaluates the 10 `origin=grading` photos with leave-one-out; `smoke:exemplars`
runs leave-one-out on the 150 tuning pool as a tuning signal (not a gate). The
14 `origin=card-search` cards (`gold.json`) are the **`image_search` identity
gate only** — their condition is too homogeneous (LP/NM only) to gate condition.

If the exemplar pack is absent (e.g. production without the dev asset), the
loader returns an empty list and the handler degrades to the text-only rubric.
Never throws.

## Consequences

- **Positive:** concrete visual anchors per tier stabilise grading; no new
  infrastructure; eval stays honest via leave-one-out and a separate held-out
  set.
- **Negative:** each call sends ~6 images (5 reference + 1 user), raising cost
  and latency vs single-image (median ~1.3s, occasional borderline-case spike).
  Controlled by `GRADING_EXEMPLARS_PER_GRADE` (default 1).
- **Known limitation:** DMG photos still read as MP — deep creases and layer
  separation are not salient enough from a single front photo. The manifest
  itself warns that a front photo may not show all wear that determined the
  grade. `smoke:grading` hit rate 80% (≥70% bar); DMG remains the weakest tier.
  The 50 held-out gate (10/tier) gives a tier-spanning generalisation reading
  beyond the LP/NM-only 14-card pack.
- **Asset boundary:** the `origin=grading` and `origin=exemplars` photos in
  `test-cards/exemplars/` are © TCGrader / owners, internal dev assets only —
  not shipped in production bundles. Production deployments without the pack
  degrade gracefully to the text rubric.
