# Print language pools (en / fr / it / de / es / pt / zh-tw / ja)

Updated: 2026-08-10  
Decision records: [`ADR-007`](../../adr/ADR-007-print-language-pools.md) · [`ADR-020`](../../adr/ADR-020-expand-print-language-pools.md)

## Problem

UI locale is independent of **market print language**. Collectors need to search across the print pools TCGdex actually supports — English, French, Italian, German, Spanish, Portuguese, Traditional Chinese (Taiwan), and Japanese — as separate pools, not as UI chrome translation.

## Decision

| Concern | Rule |
| --- | --- |
| UI locale (`zh-CN` / `ja` / `en`) | Product i18n (+ Agent `translate` for **English-pool** catalog text) |
| Print language filter | Selects **market print pool**: `en` · `fr` · `it` · `de` · `es` · `pt` · `zh-tw` · `ja` · `all` |
| Do **not** use | `/zh-cn` as a product pool (thin / misaligned IDs); `ko` (TCGdex 404) |

## Behavior

| `printLang` | TCGdex path | Name search |
| --- | --- | --- |
| `en` (default) | `/en/cards` | zh/ja species → English via `resolve-search-name.ts` |
| `fr` / `it` / `de` / `es` / `pt` | `/{lang}/cards` | Local-language name passes through |
| `zh-tw` | `/zh-tw/cards` | Chinese passes through; English/Japanese → zh-Hant |
| `ja` | `/ja/cards` | Kana passes through; English/Chinese → Japanese |
| `all` | Merge all 8 pools | Resolve per pool, then merge |

Stable card refs: English bare id; every other pool `{lang}.{tcgdexId}` (`fr.…`, `it.…`, `de.…`, `es.…`, `pt.…`, `zh-tw.…`, `ja.…`). Detail: `GET /{lang}/cards/{id}`.

## Set overview (APP-SET-001)

A set id belongs to **one** print pool. Resolving only via the UI locale's set-list
lang (e.g. zh-CN → `zh-tw`) 404s English set ids such as `base1`. The set page and
`GET /api/sets/[setId]` therefore search `en` / `zh-tw` / `ja` (UI lang first) until
the id is found — so a zh-CN user opening an English card's set link still works.

## Specs / code

- [`ADR-007`](../../adr/ADR-007-print-language-pools.md) · [`ADR-020`](../../adr/ADR-020-expand-print-language-pools.md)
- [`requirement.md`](../../requirement.md) — 界面语言 vs 印刷语言；搜索
- [`tcgdex-i18n-probe.md`](../tcgdex-i18n-probe.md)
- [`app/app-ac.md`](../../app/app-ac.md) APP-SRCH-001 · APP-CAT-001
- [`mvp-plan.md`](../../mvp-plan.md) M01 **Done**
- `src/lib/tcgdex/langs.ts` · `client.ts` · `src/lib/pokemon/resolve-search-name.ts`
