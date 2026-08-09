---
title: test-cards photo pack
type: ops-lesson
status: active
as_of: 2026-08-10
tags:
  - testing
  - vision
  - fixtures
related_spec: specs/test-strategy.md
related:
  - ../../test-cards/README.md
  - ../../test-cards/gold.json
  - ../../test-cards/condition-gold.json
  - ../../test-cards/exemplars/manifest.json
  - ../../adr/ADR-012-image-search-print-pool.md
  - ../../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md
---

# test-cards photo pack

## Summary
Fourteen real Pokémon card photos owned by the project (Japanese, SV era) plus 210 downloaded TCGrader photos all live under `test-cards/exemplars/`, named `{CONDITION}-{nnn}.jpg` so the filename tells the card condition. The `origin` field in `exemplars/manifest.json` records each card's source (`card-search` = 14 project-owned physical cards with M08 identity gold; `grading` = 10 hand-verified TCGrader samples with `visibleConditionNotes` used as production few-shot exemplars per ADR-019; `exemplars` = 200 TCGrader photos as a few-shot VL exemplar pool). **`gold.json`** holds expected print language, name, localId, set hint, and acceptable TCGdex stable refs (`ja.*` for the 14 project-owned cards). Default CI stays on stub `image_ref`.

## Evidence
- Files: `exemplars/NM-001.jpg`–`NM-084.jpg`, `LP-001.jpg`–`LP-053.jpg`, `MP-001.jpg`–`MP-032.jpg`, `HP-001.jpg`–`HP-028.jpg`, `DMG-001.jpg`–`DMG-027.jpg` (224 total)
- Origins: `card-search` 14 (project-owned, iPhone JPEG ~3–4 MiB), `grading` 10 (TCGrader, hand-verified), `exemplars` 200 (TCGrader, ≤1024px)
- Current pack language for the 14 `card-search` cards: **Japanese** printings (SV era)
- Capture class: iPhone JPEG ~3–4 MiB, ~4032×3024 (sample EXIF)
- Current pack language: **Japanese** printings (SV era)

## Gold schema (`test-cards/gold.json`)

| Field | Meaning |
| --- | --- |
| `file` | Path under `test-cards/` (e.g. `exemplars/LP-001.jpg`) |
| `printLanguage` | Market print pool (`en` / `zh-tw` / `ja`) |
| `expectedName` | Print-language card name |
| `expectedLocalId` | Collector number (no set total) |
| `expectedSetHint` | TCGdex set id hint |
| `acceptableCardIds` | Stable refs; candidate hit if intersection non-empty |
| `smokeCore` | If true, must hit for `smoke:m08` pass |

## Condition gold schema (`test-cards/condition-gold.json`)

| Field | Meaning |
| --- | --- |
| `file` | Path under `test-cards/` (matches `gold.json`) |
| `expectedConditionCode` | One of `NM\|LP\|MP\|HP\|DMG`; `null` until product owner labels |
| `acceptNeighbor` | If true, a one-step neighbor grade also counts as a hit |
| `smokeCore` | If true, must hit for `smoke:m09` pass |
| `neighbor` | Map of grade → adjacent grades used by the tolerance policy |

## Pass criteria (Vision smoke)

- Full pack: ≥ **70%** of cards have ≥1 candidate id in `acceptableCardIds`
- Core (`smokeCore: true`, 5 cards): **100%** hit
- Clue soft checks (logged, not hard-fail alone): name / localId overlap with gold
- Opt-in only — does not red PR on model drift

## Pass criteria (Condition smoke, `smoke:m09`)

- Full pack: ≥ **70%** of cards return `condition_code` equal to `expectedConditionCode` (or a `neighbor` grade when `acceptNeighbor`)
- Core (`smokeCore: true`): **100%** hit
- Each result must be a valid five-grade code with non-empty `rationale`
- P95 ≤ 20s; opt-in only — does not red PR on model drift

## Lesson / guidance
- Point M08/M09 closed-loop and §7.6 Vision/Condition smoke at this pack + gold.
- Production few-shot exemplars for `suggest_condition` come from the 10 `origin=grading` cards in `exemplars/manifest.json` (ADR-019); `smoke:grading` evaluates them leave-one-out.
- Do not load these binaries in PR Vitest/Playwright by default.
- Inventory: [`test-cards/README.md`](../../../test-cards/README.md); strategy: [`test-strategy.md`](../../test-strategy.md) §7.5.1 / §7.6.

## Links
- [`specs/test-strategy.md`](../../test-strategy.md)
- M08 acceptance: `npm run smoke:m08`
- M09 acceptance: `npm run smoke:m09`
- Grading exemplar acceptance: `npm run smoke:grading`
