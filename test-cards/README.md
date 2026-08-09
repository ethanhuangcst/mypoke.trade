# Test cards (real photos)

Real Pokémon TCG card photos for **manual / opt-in Live** testing of image-heavy flows (M08 `image_search`, M09 `suggest_condition`). Not used by default CI (fixture-only).

## Layout

| Path | Contents | Files | Gold / manifest |
| --- | --- | --- | --- |
| [`exemplars/`](./exemplars/README.md) | 224 real card photos merged from three prior packs (card-search, grading, exemplars), covering all five condition tiers, named `{CONDITION}-{nnn}.jpg` | `NM-001.jpg` … `DMG-027.jpg` | [`exemplars/manifest.json`](./exemplars/manifest.json) |
| [`exemplars/exemplars-clue-gold.json`](./exemplars/exemplars-clue-gold.json) | `image_search` clue gold for the 200 `origin=exemplars` cards (Phase 0, auto VL OCR + TCGdex match; 176/200 matched, 24 null) | — | `{ file, tcgdexCardId, name, localId, setHint, printLanguage }` |
| [`exemplars/exemplars-split.json`](./exemplars/exemplars-split.json) | Deterministic stratified split of the 200: 150 tuning pool (weighted by tier) + 50 held-out (exactly 10/tier, seed-fixed) | — | `{ tuning: [...], heldOut: [...] }` |
| [`exemplars/selected-exemplars.json`](./exemplars/selected-exemplars.json) | Exemplars chosen by the offline `train:exemplars` job; read by production loaders | — | `{ image_search: { files }, suggest_condition: { perGrade } }` |
| [`gold.json`](./gold.json) | M08 identity gold for the 14 physical cards (`origin=card-search` in the manifest) | — | expected name, localId, set hint, acceptable TCGdex refs |
| [`condition-gold.json`](./condition-gold.json) | M09 condition gold for the same 14 physical cards (LP/NM only; legacy fallback when `exemplars-split.json` absent) | — | expected condition code, neighbor tolerance |

All photos live in one `exemplars/` directory. The `origin` field in `exemplars/manifest.json` records which prior pack each card came from (`card-search` / `grading` / `exemplars`). `gold.json` / `condition-gold.json` `file` fields point at `exemplars/{name}.jpg`; their `renameMap` traces the 14 physical cards back to the original `IMG_44xx` capture names.

## Origins and roles

| origin | count | role |
| --- | --- | --- |
| `card-search` | 14 | Physical cards owned by the project (Japanese, SV era). **`image_search` identity gate only** (`gold.json` / `smoke:m08`). Condition is LP/NM monotone — not the `suggest_condition` gate (see 50 held-out, ADR-025). |
| `grading` | 10 | Downloaded TCGrader photos, two per tier, hand-verified. Production few-shot exemplars injected into `suggest_condition` (ADR-019); `smoke:grading` leave-one-out eval. |
| `exemplars` | 200 | Downloaded TCGrader photos, weighted by availability, resized to ≤1024px. Few-shot VL exemplar pool; split into 150 tuning + 50 held-out (10/tier). |

The production loaders (`apps/agent/src/grading-exemplars.ts`, `image-search-exemplars.ts`) read `exemplars/selected-exemplars.json` (written by the offline `train:exemplars` job) and inject only those files; if the config is absent they fall back to the `origin === "grading"` 10-card pack (ADR-019). The 50 held-out cards are never exemplars — they are the `suggest_condition` generalization gate (`smoke:m09`). The 14 `origin=card-search` cards are the `image_search` identity gate (`smoke:m08`) only.

## Intended use

| Flow | How |
| --- | --- |
| Manual UX | Upload from `exemplars/` in search (以图搜) or own-edit custom photo |
| Opt-in eval (M08) | `npm run smoke:m08` — Vision smoke against `gold.json` (14 `origin=card-search`, identity gate) ([`specs/test-strategy.md`](../specs/test-strategy.md) §7.6) |
| Opt-in eval (M09) | `npm run smoke:m09` — Condition smoke against `exemplars-split.json` 50 held-out (10/tier, condition gate); falls back to `condition-gold.json` 14 (LP/NM only) when the split is absent (§7.6) |
| Opt-in eval (grading) | `npm run smoke:grading` — leave-one-out on the 10 `origin=grading` cards |
| Opt-in eval (exemplars) | `npm run smoke:exemplars` — leave-one-out on the 150 tuning pool (tuning signal, not a gate) |
| Offline training | `npm run train:exemplars` — Phase 1 `image_search` A/B on 14 gate + Phase 2 `suggest_condition` eval-improve loop on 50 held-out → writes `selected-exemplars.json` + delta report |
| Closed-loop | Real Agent + VL when validating M08/M09 — not stub |

Do **not** wire these binaries into PR Vitest/Playwright by default (cost, non-determinism, large files). Prefer stub `image_ref` in unit/E2E; use this pack for Live smoke and human checks.

## License / privacy

`card-search` photos are of physical cards owned by the project. `grading` + `exemplars` photos are © TCGrader / their owners, used as internal dev assets. Do not treat as a public media CDN; avoid shipping into production user-facing bundles.
