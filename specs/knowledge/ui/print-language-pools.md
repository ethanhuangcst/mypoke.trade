# Print language pools (en / zh-tw / ja)

Updated: 2026-08-09  
Decision record: [`ADR-007`](../../adr/ADR-007-print-language-pools.md)

## Problem

UI locale is independent of **market print language**. Collectors need English, Traditional Chinese (Taiwan), and Japanese printings as separate TCGdex pools — not as UI chrome translation.

## Decision

| Concern | Rule |
| --- | --- |
| UI locale (`zh-CN` / `ja` / `en`) | Product i18n (+ Agent `translate` for **English-pool** catalog text) |
| Print language filter | Selects **market print pool**: `en` · `zh-tw` · `ja` · `all` |
| Do **not** use | `/zh-cn` as a product pool (thin / misaligned IDs) |

## Behavior

| `printLang` | TCGdex path | Name search |
| --- | --- | --- |
| `en` (default) | `/en/cards` | zh/ja species → English via `resolve-search-name.ts` |
| `zh-tw` | `/zh-tw/cards` | Chinese passes through; English/Japanese → zh-Hant |
| `ja` | `/ja/cards` | Kana passes through; English/Chinese → Japanese |
| `all` | Merge `en` + `zh-tw` + `ja` | Resolve per pool, then merge |

Stable card refs: English bare id; others `{lang}.{tcgdexId}` (`zh-tw.…`, `ja.…`). Detail: `GET /{lang}/cards/{id}`.

## Specs / code

- [`ADR-007`](../../adr/ADR-007-print-language-pools.md)
- [`requirement.md`](../../requirement.md) — 界面语言 vs 印刷语言；搜索
- [`tcgdex-i18n-probe.md`](../tcgdex-i18n-probe.md)
- [`app/app-ac.md`](../../app/app-ac.md) APP-SRCH-001 · APP-CAT-001
- [`mvp-plan.md`](../../mvp-plan.md) M01 **Done**
- `src/lib/tcgdex/langs.ts` · `client.ts` · `src/lib/pokemon/resolve-search-name.ts`
