# ADR-012: Image search uses card print language for TCGdex pool

## Status
Accepted

## Context
M08 `image_search` must match real photos. The `test-cards/` pack is Japanese printings. Searching only the English TCGdex pool would miss or mis-rank them. UI locale must remain independent of market print language (ADR-007).

## Decision
1. VL clues include optional `printLanguage` (`en` / `zh-tw` / `ja`); if absent, infer from script (kana → `ja`, Han → `zh-tw`, else `en`).
2. Catalog search uses that print pool first; if empty, broaden to `all`.
3. Candidate ids are stable refs (`ja.*` / `zh-tw.*` / bare English).
4. Live Vision smoke scores against [`test-cards/gold.json`](../../test-cards/gold.json); default CI uses stubs only.

## Rationale
- Aligns recognition language with the printed card, not the UI chrome language
- Reuses existing multi-pool `searchCards` / stable refs
- Rejected: English-only search (fails Japanese fixtures); always-`all` first (noisier, slower)

## Consequences
- `QWEN_VL_MODEL` (or VL-capable chat model) required for Live smoke
- Gold labels must record `printLanguage` and acceptable stable ids
- Future English/zh-tw photos extend gold without API shape changes

## Date
2026-08-09
