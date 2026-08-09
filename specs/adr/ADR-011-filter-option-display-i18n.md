# ADR-011: Filter option display i18n (rarity keys + locale-mapped set names)

## Status
Accepted

## Context
Filter chips already used i18n for dimension labels and print-language options, but rarity dropdowns showed raw TCGdex English (`Rare Holo`) and set dropdowns used English set names even when the UI locale was `zh-CN` / `ja`. Requirements expect localized option copy (e.g. `稀有度：全息稀有`) while catalog queries still match TCGdex’s English rarity strings and stable set ids.

## Decision
1. **Rarity:** Keep filter values as TCGdex English rarity strings. Map known values to `filter.rarity*` message keys for display (`rarity-i18n.ts`). Unknown rarities fall back to the raw string.
2. **Set names:** `GET /api/filters/meta?locale=` loads set lists via TCGdex print-lang mapped from UI locale (`en`→`en`, `ja`→`ja`, `zh-CN`→`zh-tw` for names). Filter value remains set **id**.
3. **Latin density:** English chips use ASCII `:` with `margin-inline` breathing room, slightly lighter weight, and short dimension label `Print` (option values stay full names).

## Rationale
- Separates **display locale** from **query identity** (same pattern as print-language pools vs UI locale)
- Avoids inventing a parallel rarity taxonomy or rewriting stored/filter contracts
- `zh-CN` has no dedicated TCGdex set-name pool; `zh-tw` names are the closest product-facing Chinese labels

## Consequences
- New rarities in `RARITY_OPTIONS` need matching `filter.rarity*` keys in all locale catalogs
- Binder/Want reuse the same meta query to overlay localized set names on collection-derived options
- Tests assert locale query param + localized labels, not English-only option copy

## Date
2026-08-09
