# exemplars pack (unified real-card photo pool)

Two hundred twenty-four real Pokémon TCG card front photos covering all five TCGplayer condition tiers, merged from three prior packs into one directory named by condition. Used as:

- **M08 image search** — gold identity labels for 14 physical cards (`gold.json`) + visual exemplars of real card photos.
- **M09 suggest condition** — production few-shot VL exemplars (10 hand-verified TCGrader samples, `origin=grading`, per [ADR-019](../../specs/adr/ADR-019-few-shot-visual-exemplars-condition-grading.md)) + a 200-card few-shot pool + condition gold for 14 physical cards (`condition-gold.json`).

This is **not** model-training data. Exemplars are supplied in-context to the VL model at inference time. Default CI does not load these binaries.

## Inventory

224 JPEGs, named `{CONDITION}-{nnn}.jpg`. Cards are numbered sequentially per condition, ordered by origin: `card-search` → `grading` → `exemplars`.

| Condition | Count | Grade range | Of which card-search | grading | exemplars |
| --- | --- | --- | --- | --- | --- |
| NM  | 84 | 8.5–10.0 | 3 | 2 | 79 |
| LP  | 53 | 7.3–8.4  | 11 | 2 | 40 |
| MP  | 32 | 6.5–7.1 | 0 | 2 | 30 |
| HP  | 28 | 5.5–6.4  | 0 | 2 | 26 |
| DMG | 27 | 3.0–5.3  | 0 | 2 | 25 |
| **Total** | **224** | | **14** | **10** | **200** |

## Origins (the `origin` field in `manifest.json`)

| origin | count | what it is | role |
| --- | --- | --- | --- |
| `card-search` | 14 | Photos of physical cards owned by the project (Japanese, SV era) | M08 identity gold (`gold.json`) + M09 condition gold (`condition-gold.json`); held-out eval set |
| `grading` | 10 | Downloaded TCGrader photos, two per tier, hand-verified visible condition, with `visibleConditionNotes` | Production few-shot exemplars injected into `suggest_condition` (ADR-019); `smoke:grading` leave-one-out eval |
| `exemplars` | 200 | Downloaded TCGrader photos, weighted by availability across tiers, resized to ≤1024px | Few-shot VL exemplar pool for M08/M09 |

The production loader (`apps/agent/src/grading-exemplars.ts`) and `smoke:grading` select only `origin === "grading"` cards, so the 10 hand-verified samples remain the injected exemplars — the other 214 cards do not change production behavior.

## Source

- `card-search`: physical cards owned by the project (Japanese, Scarlet & Violet era).
- `grading` + `exemplars`: https://www.tcgrader.com (AI card-grading service). Bulk-scanned sitemaps, extracted each card's TCGrader numeric grade and front-of-card S3 image URL, downloaded and (for `exemplars`) resized to ≤1024px.
- Per-card provenance (origin, old filename, grade, card name, source URLs) is in [`manifest.json`](./manifest.json). The `renameMap` in `gold.json` / `condition-gold.json` traces the 14 `card-search` cards back to their original `IMG_44xx` capture names.

## Evidence boundary

TCGrader grades reflect the **whole card** (front + back + corners). A single front photo may not show all wear that determined the grade. Condition labels for `grading`/`exemplars` cards are **bucketed from the TCGrader numeric grade**; `card-search` labels are product-owner gold. Treat `grading`/`exemplars` as condition *exemplars* (visual references), not as hard gold labels. Verify in hand before using any single card as a gold label for automated tests.

## License / privacy

`card-search` photos are of physical cards owned by the project. `grading` + `exemplars` photos are © TCGrader / their respective owners, used here as **internal development exemplar assets only**. Do not redistribute or ship in production user-facing bundles.

## Intended use

| Flow | How |
| --- | --- |
| Few-shot exemplars (M09) | `grading-exemplars.ts` injects one labeled `origin=grading` photo per grade into the VL prompt (ADR-019) |
| Opt-in eval M08 | `npm run smoke:m08` — Vision smoke against `gold.json` (14 `card-search` cards) |
| Opt-in eval M09 | `npm run smoke:m09` — Condition smoke against `condition-gold.json` (14 `card-search` cards) |
| Opt-in eval grading | `npm run smoke:grading` — leave-one-out on the 10 `origin=grading` cards |
| Not for default CI | Do not load these binaries in PR Vitest/Playwright by default |

## Related

- [`manifest.json`](./manifest.json) — per-card metadata (origin, grade, source)
- [`../gold.json`](../gold.json) — M08 identity gold (14 `card-search` cards)
- [`../condition-gold.json`](../condition-gold.json) — M09 condition gold (14 `card-search` cards)
- [`../../specs/adr/ADR-019-few-shot-visual-exemplars-condition-grading.md`](../../specs/adr/ADR-019-few-shot-visual-exemplars-condition-grading.md)
- [`../../specs/knowledge/testing/test-cards-pack.md`](../../specs/knowledge/testing/test-cards-pack.md)
