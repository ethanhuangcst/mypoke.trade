# ADR-028: `estimate_listing` is separate from `valuate`; refuse when a listing exists

## Status

Accepted — 2026-08-10 (M11)

## Context

Catalog / official-card price slots needed a fill when TCGdex exposes no usable TCGPlayer USD. Owned-copy valuation (`valuate`, C5) already exists but requires a collector `condition_code` and must not be reused as a marketplace listing surrogate.

## Decision

1. Add Agent task **`estimate_listing`** (C7) with finish tool `finish_listing_estimate`, forced `price_source: "ai"` and `disclaimer_key: "agent.disclaimer.listing_estimate"`.
2. Re-check TCGdex via the same USD picker as Web (`pickUsd`, including top-level `pricing` when `variants_detailed` is empty). If a usable USD exists → structured **`LISTING_EXISTS`** (HTTP 409); never return an AI price that would override the marketplace figure.
3. Retrieve with purpose **`listing_estimate`** (RAG enum) so query hints bias toward market-vs-listing / liquidity semantics without inventing a second index.
4. Web BFF `POST /api/agent/estimate-listing` is **session-optional** (browse surfaces are public); UI only calls it when `priceUsd == null` and never when `priceSource === "tcgdex"`.

## Consequences

- Product copy and DQ labels must distinguish TCGdex listing vs AI reference.
- Corpus completeness (RAG-CORP-002) is a hard dependency for honest RAG citations on this path.
- `valuate` remains the only path that consumes `condition_code` for owned copies.
