# exemplars pack (200-card few-shot visual pool)

Two hundred real Pokémon TCG card front photos covering all five TCGplayer condition tiers, used as a **few-shot visual exemplar pool** for `poketrade-agent`:

- **M08 image search** — exemplars of what real card photos look like (so the VL model can recognize prints from a photo).
- **M09 suggest condition** — exemplars of each condition tier (NM/LP/MP/HP/DMG) so the VL model has visual references for grading.

This is **not** model-training data. Per [ADR-019](../../specs/adr/ADR-019-few-shot-visual-exemplars-condition-grading.md), exemplars are supplied in-context to the VL model at inference time. Default CI does not load these binaries.

## Inventory

200 JPEGs, named `{CONDITION}-{nnn}.jpg`, resized to ≤1024px longest side (JPEG q88). Total ~38 MiB.

| Condition | Count | TCGrader grade range | Bucket rule |
| --- | --- | --- | --- |
| NM  | 79 | 8.5–10.0 | grade ≥ 8.5 |
| LP  | 40 | 7.3–8.4  | 7.3 ≤ grade < 8.5 |
| MP  | 30 | 6.5–7.1  | 6.5 ≤ grade < 7.3 |
| HP  | 26 | 5.5–6.4  | 5.5 ≤ grade < 6.5 |
| DMG | 25 | 3.0–5.3  | grade < 5.5 |

Distribution is **weighted by availability with a floor**: every tier gets at least 25 exemplars (so condition recognition has enough references for the rare tiers), and the remainder is split proportional to availability, so the abundant tiers (NM/LP) still dominate — matching what the agent will see in production.

## Source

- Site: https://www.tcgrader.com (AI card-grading service).
- Method: bulk-scanned the 71 TCGrader graded-Pokémon sitemaps (~70k card pages), sampled 5000 pages, extracted each card's TCGrader numeric grade and front-of-card S3 image URL, then selected 200 by the distribution above. Each image was downloaded and resized to ≤1024px.
- Per-card provenance (grade, card name, source front URL, source page URL) is in [`manifest.json`](./manifest.json).

## Evidence boundary

TCGrader grades reflect the **whole card** (front + back + corners). A single front photo may not show all wear that determined the grade (e.g. back whitening, corner dings). The condition label here is **bucketed from the TCGrader numeric grade**, not from re-grading the front photo. Treat these as condition *exemplars* (visual references), not as hard gold labels. Verify in hand before using any single card as a gold label for automated tests.

## License / privacy

Photos are © TCGrader / their respective owners, used here as **internal development exemplar assets only**. Do not redistribute or ship in production user-facing bundles. The binaries are committed to this repo for reproducibility of agent evals; if that becomes a concern, move them to an external object store and keep only `manifest.json` + `README.md` in the repo.

## Intended use

| Flow | How |
| --- | --- |
| Few-shot exemplars (M08/M09) | Sample N exemplars per tier from this pack and include them in the VL prompt context per ADR-019 |
| Opt-in eval | Use as a larger condition pool alongside [`../grading/`](../grading/README.md) for `smoke:m09` and manual checks |
| Not for default CI | Do not load these 200 binaries in PR Vitest/Playwright by default |

## Related

- [`manifest.json`](./manifest.json) — per-card metadata
- [`../card-search/`](../card-search/README.md) — 14 physical-card pack (M08 gold)
- [`../grading/`](../grading/README.md) — 10 hand-verified condition samples
- [`../../specs/adr/ADR-019-few-shot-visual-exemplars-condition-grading.md`](../../specs/adr/ADR-019-few-shot-visual-exemplars-condition-grading.md)
- [`../../specs/knowledge/testing/test-cards-pack.md`](../../specs/knowledge/testing/test-cards-pack.md)
