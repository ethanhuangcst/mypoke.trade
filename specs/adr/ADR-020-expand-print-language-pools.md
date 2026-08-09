# ADR-020: Expand print language pools to all TCGdex-supported languages

## Status

Accepted

## Context

The print-language filter originally covered only `en`, `zh-tw`, `ja`, with `all` defined as those three pools merged (ADR-007). This matched the MVP's primary markets.

When testing `suggest_condition` / `image_search` with the real graded photos in `test-cards/exemplars/` (the `origin=grading` cards, which include French `Dracaufeu` and Italian `Kingler` cards), the VL model correctly OCR'd `printLanguage: "fr"` / `"it"`, but:

1. `imageSearchCluesSchema` rejected non-`en/zh-tw/ja` codes → `VISION_FAILED` (fixed in a prior change by accepting any string).
2. Even after that, `inferPrintLanguage` mapped `fr` → `en`, so the agent searched the English pool for "Dracaufeu" and found nothing.
3. In the WebApp, changing the print-language chip to `all` still returned nothing, because `langsForFilter("all")` only queried `en + zh-tw + ja` — TCGdex's `fr`/`it`/`de`/`es`/`pt` pools were never queried.

A user reported this as a bug: "全部" (all) implies all languages but only covered three.

Verification (2026-08-10): TCGdex supports `en`, `fr`, `it`, `de`, `es`, `pt`, `zh-tw`, `ja` (each returns data for `/v2/{lang}/sets/base1`); `ko` returns 404.

## Decision

Expand the supported print pools to all eight TCGdex-supported languages: `en`, `fr`, `it`, `de`, `es`, `pt`, `zh-tw`, `ja`. `all` now merges **all eight** pools.

Changes:
- `src/lib/tcgdex/langs.ts`: `TCGDEX_PRINT_LANGS` = all eight; `PREFIXED_LANGS` = every non-`en` pool (refs prefixed `{lang}.{id}`); `parsePrintLangFilter`, `langsForFilter`, `formatCardRef`, `parseCardRef`, `collatorLocaleForPrintLang` updated.
- `apps/agent/src/vision.ts` `inferPrintLanguage`: trusts a declared language if it is one of the eight supported pools (so a French card searches the `fr` pool directly).
- Filters meta route + i18n: chips and labels for `fr`/`it`/`de`/`es`/`pt` in en/zh-CN/ja.
- `requirement.md` + `knowledge/ui/print-language-pools.md` updated.

## Rationale

- "全部" should mean all pools the upstream supports; the previous three-pool definition was a surprising gap.
- Searching the native pool directly (e.g. `fr` for `Dracaufeu`) returns correct results where cross-language name matching would fail.
- TCGdex already serves these pools; no upstream change needed.

## Consequences

- **Positive:** French/Italian/German/Spanish/Portuguese cards are now searchable; `image_search` returns candidates for non-English printings; `all` is honest.
- **Negative:** `all` now queries 8 endpoints in parallel (list/search), raising latency and TCGdex load vs 3. Acceptable for an opt-in "all" filter; per-pool chips avoid the cost for targeted searches.
- **Follow-up:** cross-language name mapping (`resolve-search-name.ts`) currently targets en/zh-tw/ja; fr/it/de/es/pt searches rely on the local-language name passing through, which works for native queries but not for searching a French card from a Japanese UI. Out of scope for this change.
