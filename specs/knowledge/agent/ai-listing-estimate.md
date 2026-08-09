# AI listing estimate (no TCGdex marketplace price)

Updated: 2026-08-09

## Problem

Some printings have **no TCGPlayer USD listing** in TCGdex (promos, thin markets, mapping gaps). Catalog tiles then show `USD —`. Separately, the app must still fix parsers that ignore top-level `pricing` before treating a card as “no listing.”

## Product decision (M11)

When TCGdex **confirmed** has no usable USD listing:

1. Web asynchronously calls Agent task **`estimate_listing`** (capability **C7**).
2. Agent uses **C2** (re-check listing empty) + **C3** (`poke_rag_retrieve`) + LLM → `finish_listing_estimate`.
3. UI shows USD amount with a visible **AI-provided** marker (`price_source: "ai"`).
4. If TCGdex later has a listing, **never** keep AI over marketplace.

## Not the same as copy valuation

| | `valuate` (C5, M06) | `estimate_listing` (C7, M11) |
| --- | --- | --- |
| Target | Owned copy + condition | Printing market slot |
| Condition | Required | Forbidden |
| Override listing | May use listing as anchor | Must refuse if listing exists |

## Specs

- [`mvp-plan.md`](../../mvp-plan.md) § M11
- [`agent/agent-design.md`](../../agent/agent-design.md) §4.4
- [`agent/agent-ac.md`](../../agent/agent-ac.md) AGT-LIST-001/002
- [`app/app-ac.md`](../../app/app-ac.md) APP-PRICE-001
- [`capabilities.md`](./capabilities.md)
