# ADR-015: Synthesize CDN image URL when TCGdex API omits `image`

## Status
Accepted — **amended by [ADR-022](./ADR-022-catalog-grid-requires-real-art.md)** (2026-08-10): synthesis still fills missing `image`, but **grid inclusion** requires verified real art (API `image` or CDN 2xx). Artless 404 URLs must not enter catalog/search grids.

## Context
TCGdex list/detail endpoints omit the `image` field for some printings — notably Mega-era Japanese sets (`M1S`, `M1L`) and some SM-era cards. The App's `hasCatalogArt` filter dropped these briefs, causing:

- **Wrong match (C1):** `ボチ 047` returns `SV1V-047` (with image) and `M1S-047` (without); only SV1V survives → user sees the wrong printing.
- **Empty result (C4):** `キルリア 041` returns only `M1S-041` (no image) → the sole correct hit is dropped → "card not found."

CDN (`assets.tcgdex.net`) still serves art at a predictable path: `{lang}/{series}/{setId}/{localId}`.

## Decision
When TCGdex API omits `image`, synthesize the CDN base URL from the card's `id` and `localId`:

```
https://assets.tcgdex.net/{lang}/{series}/{setId}/{localId}
```

where `series` is the leading alphabetic prefix of `setId` (e.g. `M1S` → `M`, `SV4a` → `SV`).

Implementation: `synthesizeCatalogImageBase` + `withResolvedCatalogImage` in `src/lib/tcgdex/map.ts`. List and detail mappers call `resolveCatalogImage` which falls back to the synthesized URL. `hasCatalogArt` then keeps the hit.

## Rationale
- **Rejected: drop no-image hits.** Drops the only correct match for M1S cards → empty results, user reports "can't find card."
- **Rejected: fetch CDN HEAD per hit.** Adds latency and rate-limit risk to every list query.
- **Chosen: convention-based synthesis.** CDN path is stable and predictable; `imageUrlFromBase` already appends `/high.webp`.
- **Superseded risk acceptance:** treating unchecked synthesized URLs as grid-eligible caused broken Unown (`exu`) tiles. Grid gate is now ADR-022 (verify CDN or require API `image`).

## Consequences
- M1S/M1L and other no-image sets still get a synthesized URL when CDN serves art (ADR-022 verifies before grid include).
- Genuinely artless printings (e.g. Unseen Forces Unown Collection `exu`) are excluded from grids.
- If TCGdex changes CDN path structure, synthesis + verify both fail closed for grid — mitigate via smoke / mismatch notes.

## Date
2026-08-09
