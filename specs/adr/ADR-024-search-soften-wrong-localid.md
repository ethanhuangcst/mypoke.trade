# ADR-024: Soften search to name-only when OCR localId matches no printing

## Status

Accepted

## Context

After image recognize, the UI prefills `queryFromClues` as `{name} {localId}` and auto-runs text search (ADR-013). VL/OCR frequently misreads collector numbers (e.g. French **Dracaufeu** read as `41`; real printings are `3`/`4`/`5`…).

`searchInLang` tried name+localId AND first (correct when the number is right), then name-only + client-side filter by localId. When **no** printing matched that number, it returned the empty AND result — so `Dracaufeu 41` + `printLang=all` showed zero hits even though name-only returned 24 French printings. Users reported this as “全部仍搜不到法文卡”.

Set/rarity already soften via `searchFilterAttempts` before empty (ADR-related M08 hardenings). localId had no equivalent last resort.

Alternatives considered:
- **Always drop localId from the prefilled query** — loses precision when OCR is correct.
- **Keep empty AND** — honest about the wrong number but hides usable candidates; poor UX after a successful recognize.
- **Name-only fallback when filtered-by-localId is empty** — keeps precision on hit; never blanks when the name alone matches.

## Decision

In `src/lib/tcgdex/client.ts` `searchInLang`, when name+localId is requested and the client-side localId filter yields no items, but name-only listing has items, **return the name-only list** instead of the empty AND result.

Precision is preserved whenever any printing matches the read number (those paths return earlier). Softening localId is last-resort only, parallel to softening set/rarity.

## Rationale

A wrong OCR number should not hide real candidates the collector can pick from. The recognize panel still shows the (possibly wrong) number for transparency; the result grid stays useful.

## Consequences

- **Positive:** French Dracaufeu (and similar OCR-number misses) surface candidates under `all` / native pools.
- **Trade-off:** When the number is wrong, results are broader than the literal query string — acceptable; the search box still shows `name number` so the user can edit.
- **Docs:** ops lesson in [`knowledge/ops/agent-image-search.md`](../knowledge/ops/agent-image-search.md) (Number OCR row).

## Date

2026-08-10
