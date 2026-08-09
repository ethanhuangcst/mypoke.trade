# ADR-022: Catalog / search grid requires real art (verified)

## Status
Accepted

## Context
[ADR-015](./ADR-015-synthesize-cdn-image-when-api-omits.md) synthesizes a TCGdex CDN URL when the list/detail API omits `image`, then treats that string as enough for `hasCatalogArt`. That fixed Mega-era Japanese hits (`M1S` / `M1L`) whose CDN objects exist.

It also admitted **artless** printings into the official catalog and search grids — notably **Unseen Forces Unown Collection** (`exu`: `exu-!`, `exu-%3F`, letters). For those:

- TCGdex brief `image` is always `null`
- Synthesized paths (`en/exu/exu/…` or even `en/ex/exu/…`) **404** on `assets.tcgdex.net`
- Default `en` catalog sorts `exu-!` / `exu-%3F` first → broken-image tiles on the home grid

ADR-015 accepted “CDN may 404; `<img>` degrades.” Product now rejects that for **grid** surfaces: **no real art → do not enter the grid**.

## Decision
For **catalog list and text-search result grids**:

1. **Real art** means either:
   - TCGdex brief/detail provided a non-empty `image` URL, or
   - A synthesized CDN URL (ADR-015) returns **HTTP 2xx** on a cheap existence check (`HEAD`, fallback `GET` if needed), cached in-process
2. Briefs that fail both checks are **dropped** before `pageSize` fill (over-fetch still applies).
3. Synthesis **remains** for candidates that pass the check (M1S/M1L keep working).
4. Detail / deep-link may still resolve a synthesized URL for display; the grid gate is the hard product rule.

## Rationale
- **Rejected: keep ADR-015 “404 OK in grid”.** Broken tiles on default catalog.
- **Rejected: drop all synthesized URLs (API `image` only).** Regresses C1/C4 M1S search (CDN art exists, API omits field).
- **Rejected: static denylist of sets (`exu` only).** Incomplete; next artless set repeats the bug.
- **Chosen: verify before include.** Extra HEAD only for briefs missing API `image` (small subset per page); cache hits/misses to bound cost.

## Consequences
- Unown Collection and other CDN-missing printings no longer appear as broken tiles in catalog/search grids.
- M1S/M1L (and similar) still appear when CDN responds 2xx.
- List cache key must bump when behavior changes.
- HEAD failures (timeout / network) treat as **no art** for that request (fail closed for grid quality).

## Date
2026-08-10
