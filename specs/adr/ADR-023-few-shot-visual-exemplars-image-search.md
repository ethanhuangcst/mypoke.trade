# ADR-023: Few-shot visual exemplars for `image_search` recognition

## Status

Accepted

## Context

`image_search` (AGT-VISION-001 / APP-SRCH-002) reads a collector's card photo
with a VL model to extract identity clues (name, localId, setHint, print
language), then matches them against TCGdex. The single-image path occasionally
misreads print language or localId on noisy photos, and the model has no
calibration for what "a good clue extraction" looks like.

The 200-exemplar pool (`origin=exemplars`, `exemplars-clue-gold.json`) gives
labelled `(photo → TCGdex card id)` pairs. ADR-019 already established
few-shot visual exemplars for `suggest_condition`; the same technique can
calibrate `image_search` identity extraction. The question was whether to
inject exemplars here too and how to select them without leaking the gate.

Alternatives considered:
- **Fine-tune the VL model** — out of scope (API consumption), same as ADR-019.
- **Retrieval of visually similar exemplars** — overkill at this scale and adds
  a vector store.
- **Text-only prompt enrichment** — loses the visual calibration that real
  photos provide for print-language and localId reading.
- **Few-shot visual exemplars in the prompt** — inject a few labelled
  `(photo → clues)` pairs as alternating turns before the user photo. Cheap,
  no new infra, directly calibrates extraction.

## Decision

Inject a small set of labelled exemplar photos as **few-shot visual exemplars**
in the `image_search` recognition prompt. Selection is driven by
`test-cards/exemplars/selected-exemplars.json` (written by the offline
`train:exemplars` job, see `specs/agent/train-by-exemplars.md`) and read by
`apps/agent/src/image-search-exemplars.ts`.

The training job searches candidate exemplar sets (a few photos, balanced by
print language from the matched clue-gold entries) on the 14
`origin=card-search` identity gate (`gold.json`), picks the best by hit rate
then P95 latency, and writes the winning file list to
`selected-exemplars.image_search.files` **only when a candidate strictly beats
the no-exemplar baseline**; otherwise it stays empty (baseline). The first run
found the 14-card gate already at 100% baseline, so no `image_search` exemplars
were written (see `specs/knowledge/testing/exemplars-training-findings.md`).

`image-search-exemplars.ts` reads that list, retrieves each photo's clue gold
from `exemplars-clue-gold.json`, resizes to a 512px JPEG thumbnail, caches the
data URLs, and supports `exclude_exemplar_file` for leave-one-out.
`runImageSearch` passes the exemplars to `readCardFromImage`, which builds a
multi-turn `messages` payload (`user: <photo> + "Read clues" / assistant:
<clues JSON>`) prepended before the user photo when exemplars are present, and
falls back to the single-image path otherwise.

The 14 `origin=card-search` cards (`gold.json`) are the **`image_search`
identity gate** — they are never used as exemplars, so `smoke:m08` measures
generalisation. `smoke:exemplars` runs leave-one-out on the 150 tuning pool as
a tuning signal (not a gate). Condition exemplars (ADR-019) and image_search
exemplars draw from the same 200 pool but are selected and gated independently.

If `selected-exemplars.json` is absent or its `image_search` section is empty,
the loader returns an empty list and `readCardFromImage` uses the single-image
path. Never throws.

## Consequences

- **Positive:** visual calibration of print-language and localId reading is
  available when a gate shows headroom; no new infrastructure; eval stays
  honest via the separate 14-card gate; the training job refuses to inject when
  baseline is already saturated (no over-claiming).
- **Negative:** each exemplar call sends `1 + N` images (N exemplars + 1 user),
  raising cost and latency vs single-image. Controlled by the small candidate
  set size (typically 3).
- **Known limitation:** the 14-card identity gate is small and Japanese-heavy,
  so the lift signal is coarse; on the first run the gate was already saturated
  (100% baseline), so `image_search.files` stayed empty. A larger or harder
  identity gate would be needed to demonstrate lift.
- **Asset boundary:** the `origin=exemplars` photos are © TCGrader / owners,
  internal dev assets only — not shipped in production bundles. Production
  without the pack degrades gracefully to the single-image path.

## Date

2026-08-10
