---
title: Local Agent image_search (M08)
type: ops-lesson
status: active
as_of: 2026-08-10
tags:
  - agent
  - vision
  - m08
related_spec: specs/agent/agent-ac.md
related:
  - ../testing/test-cards-pack.md
  - ../../adr/ADR-012-image-search-print-pool.md
  - ../../adr/ADR-013-image-recognize-auto-search-clear.md
  - ../../adr/ADR-020-expand-print-language-pools.md
  - ../../adr/ADR-024-search-soften-wrong-localid.md
---

# Local Agent image_search (M08)

## Summary
M08 needs a **VL-capable** DashScope model, a process that has loaded `/v1/tasks/image_search`, and honest error mapping. VL name hallucinations are mitigated by OCR-first prompting plus `reconcileClueName` from `rawText`.

## Evidence
- Missing `QWEN_VL_MODEL` (fallback to `qwen-plus`) produced empty/wrong clues; chat models must not silently substitute for Vision.
- Stale Agent without M08 routes returned HTTP 404; early mapping showed「请求无效」(`error.invalid_request`). Fixed: Agent/BFF use `error.agent.unavailable`.
- Observed VL species swap (e.g. photo ネイティオ → clue ニョロトノ); reconcile prefers title lines in `rawText` when present.
- TCGdex/MCP failure: return clues with empty candidates rather than failing the whole task when clues are usable for text search.
- Grading-pack smoke (2026-08-10): Trainer/French cards returned `VISION_FAILED` even though VL OCR succeeded — Zod rejected `attack: null` / `ability: null` and `printLanguage: "fr"` (enum was only `en|zh-tw|ja`). Schema now uses `.nullish()` for ability/attack and `z.string()` for printLanguage; `inferPrintLanguage` trusts any of the eight TCGdex pools (ADR-020).
- `Dracaufeu 41` + `printLang=all` returned 0 hits until name-only fallback when localId matches nothing (ADR-024).

## Lesson / guidance

| Topic | Guidance |
| --- | --- |
| Env | Set `QWEN_VL_MODEL` (e.g. `qwen-vl-plus`). Unset → `VISION_FAILED`; do not fall back to non-VL chat. |
| Restart | After pulling M08 Agent code, restart `npm run agent` / `make up` so the route exists. |
| Errors | Unknown route / down Agent → `error.agent.unavailable`, never `error.invalid_request` for that case. |
| Clues | Card **name** in the recognize panel is print original only (no `/译文`). Skills/moves may still show translation. |
| Filters | UI applies set + rarity + printLang from clues; rarity via `normalizeRarityHint` → TCGdex option or `all`. |
| Rarity | JA corner C/U/R → Common/Uncommon/Rare; `None`/`レアリティ`/unknown → `all`; never default `Rare`. TCGdex SV4a etc. often has `null`/`"None"` for common cards — hard-filtering by rarity empties results. |
| Set OCR | Printed codes like **M1S** are often misread as **SV1S**. Physical `047/063` + illustrator/attacks for ボチ → TCGdex **`M1S-047`** (メガシンフォニア), not `SV1S-047`（サダイジャ）. `normalizeSetHint` corrects via collector total (063→M1S, 078→SV1S). Search softens set/rarity when name+number would otherwise be empty. |
| Clue schema | VL may emit `ability`/`attack` as `null` (Trainers) and `printLanguage` beyond `en/zh-tw/ja` (`fr`, `it`, …). Schema must accept nullish ability/attack and any string printLanguage — reject → false `VISION_FAILED`. Map unsupported codes only at search-pool inference time (ADR-020). |
| Number OCR | VL/OCR often misreads card numbers (e.g. French **Dracaufeu** read as `41`; real printings are `3`/`4`/`5`…). `searchInLang` keeps name+number precise when the number matches, but when it matches **no** printing it falls back to **name-only** matches rather than blanking — [ADR-024](../../adr/ADR-024-search-soften-wrong-localid.md). Eight print pools: [ADR-020](../../adr/ADR-020-expand-print-language-pools.md). |
| VL prompt | OCR-first: full collector `041/063`; exact set code (M1S≠SV1S); rarity only from clear C/U/R letter, else null. `reconcileClueName` prefers `rawText` title when VL swaps species. |
| Session | `image-recognize-session` (memory + `sessionStorage`) bridges catalog upload → `/search` soft navigation. |
| Storage | Upload is **ephemeral** (BFF memory → Agent `data:` URL); **no** `public/uploads` write — [ADR-029](../../adr/ADR-029-no-local-disk-user-images.md) · [ops/user-image-storage.md](./user-image-storage.md). |
| UX | Auto text-search after recognize; × clears all — see [ADR-013](../../adr/ADR-013-image-recognize-auto-search-clear.md). Re-upload clears during loading — [ADR-014](../../adr/ADR-014-image-recognize-reupload-clears-search.md). |
| Loading UI | Dex-scan loading: upload thumb + yellow scan beam + indeterminate foil progress (not static "正在识别…" only). Soft wait ~10s. Mock: `18?phase=loading`. Decision: [ADR-016](../../adr/ADR-016-image-recognize-dex-scan-loading.md). |
| Smoke | Live: `npm run smoke:m08` + [`test-cards/`](../../../test-cards/); PR E2E stubs BFF. 14/14 HIT (100%), core 5/5. |
| Few-shot (NFR) | Optional ICL exemplars via AGT-QUAL-001 / ADR-023: offline `train:exemplars` writes `selected-exemplars.image_search.files`; runtime loader injects only when non-empty. First run: 14-gate already 100% baseline → files stayed empty (no cost for zero lift). |
| Field mismatches | Living case log: [`testing/image-search-mismatch-findings.md`](../testing/image-search-mismatch-findings.md) (缺图丢弃、Rare vs `-`、同招式再录等). |
| CDN art | When TCGdex omits `image`, App synthesizes `https://assets.tcgdex.net/{lang}/{series}/{setId}/{localId}` (e.g. `ja/M/M1S/041`) and **includes the hit in the grid only if CDN responds 2xx** (or API already had `image`). Artless sets (e.g. `exu` Unown Collection) stay out of the grid — [ADR-015](../../adr/ADR-015-synthesize-cdn-image-when-api-omits.md) · [ADR-022](../../adr/ADR-022-catalog-grid-requires-real-art.md). |

## Links
- Tech env: [`tech-spec.md`](../../tech-spec.md) (`QWEN_VL_MODEL`)
- AC: [`agent/agent-ac.md`](../../agent/agent-ac.md) (AGT-VISION-001 · AGT-QUAL-001) · [`app/app-ac.md`](../../app/app-ac.md) APP-SRCH-002
- NFR plan: [`agent/train-by-exemplars.md`](../../agent/train-by-exemplars.md)
- Print pool: [ADR-012](../../adr/ADR-012-image-search-print-pool.md) · few-shot: [ADR-023](../../adr/ADR-023-few-shot-visual-exemplars-image-search.md)
- Mismatch log: [`testing/image-search-mismatch-findings.md`](../testing/image-search-mismatch-findings.md)
- CDN art: [ADR-015](../../adr/ADR-015-synthesize-cdn-image-when-api-omits.md)
