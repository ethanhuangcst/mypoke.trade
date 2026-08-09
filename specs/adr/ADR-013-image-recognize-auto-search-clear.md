# ADR-013: Image recognize auto-searches; dismiss clears all query state

## Status
Accepted

## Context
M08「图片找卡」UX iterated during implementation:

1. Early: show AI facts → user clicks「搜索」.
2. Intermediate: autofill query/filters; keep search results when closing the recognize panel.
3. Product feedback (2026-08-09): still autofill「卡名 卡号」, but **run text search automatically**; closing with the circular × must **clear** search box, filters, session, and results.

Keeping results after dismiss conflicted with “image session owns the query” mental model for kid-friendly flows.

## Decision
1. On successful `image_search` clues: prefill `queryFromClues` (`name localId`), apply `filtersFromClues` (set / rarity / printLang), and **immediately** run the existing text-search path (no extra submit click).
2. Recognize panel stays visible above results until the user dismisses it.
3. Dismiss (×): clear recognize session, reset filters to defaults, clear query/results (search route → unsearched state).

## Rationale
- Fewer steps than “fill then click Search”
- Dismiss = end the image-search session, not “hide chrome only”
- Rejected: keep results on dismiss (left stale filters after “I’m done with this photo”); manual-only search (extra friction after recognition)

## Consequences
- Catalog upload navigates to `/search?…` with session restore so auto-search still runs
- E2E asserts auto-navigation/results and empty state after close
- Placeholder / hint copy must describe auto-search, not “click Search”
- Supersedes interim “× only closes panel” notes in earlier M08 drafts

## Date
2026-08-09
