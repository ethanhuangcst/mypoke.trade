# Catalog / search grid: real art only

## Rule

Tiles in the official catalog and text-search grids must have **real art**:

| Source | Grid include? |
| --- | --- |
| TCGdex brief `image` present | Yes |
| API omits `image`, synthesized CDN URL returns 2xx | Yes (ADR-015 + ADR-022) |
| API omits `image`, CDN 404 / check fails | **No** — do not show a broken tile |

## Known artless example

**Unseen Forces Unown Collection** (`exu`, e.g. `exu-!`, `exu-%3F`): API `image` null; CDN has no object. Without ADR-022 they sorted to the front of the default `en` catalog as broken images.

## Implementation pointers

- List path: `listCardsInLang` in `src/lib/tcgdex/client.ts`
- Synthesis: `synthesizeCatalogImageBase` / `withResolvedCatalogImage` in `map.ts`
- Decision: [ADR-022](../../adr/ADR-022-catalog-grid-requires-real-art.md)

## Date

2026-08-10
