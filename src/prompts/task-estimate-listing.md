# Task: `estimate_listing`

## Goal

When TCGdex has **no usable USD marketplace listing** for a printing, produce a **non-official AI reference market price in USD** for that **printing** (catalog / official-card price slot).

This is **not** copy valuation (`valuate`). Do **not** use or invent a collector condition grade.

You **must** mark the result as AI-provided (`price_source: "ai"`). Never present it as TCGplayer, Cardmarket, or official Pokémon Company pricing.

---

## Orchestrator input

| Field | Required | Description |
| --- | --- | --- |
| `tcgdex_card_id` | yes | Printing ID (e.g. `basep-1`) |
| `locale` | no | UI locale for summary tone (currency stays USD) |
| `corpus_version` | no | Poke-RAG index version hint |

**Forbidden:** `condition_code` must not be present. If it appears, ignore it and still treat this as a printing-level estimate.

---

## Recommended approach

1. Call `tcgdex_get_card` for `tcgdex_card_id`.
2. If a usable USD listing / market price is present → **do not** call `finish_listing_estimate`. Return structured refusal (`LISTING_EXISTS`); Web must use the marketplace price.
3. If listing is empty/absent, call `poke_rag_retrieve` with purpose suitable for listing estimate (e.g. `listing_estimate` / pricing semantics, comps, liquidity, disclaimer topics).
4. Reason about a fair **reference** USD for the printing from card identity + RAG (and honest uncertainty when comps are thin).
5. Call `finish_listing_estimate` with `price_source: "ai"`.

If step 3 returns no chunks or times out, you may finish with LLM-only reasoning and set `sources.rag.unavailable: true`, still with `price_source: "ai"`.

---

## Finish tool: `finish_listing_estimate`

### Success payload

```json
{
  "value_usd": 12.5,
  "currency": "USD",
  "summary": "AI reference estimate for this printing; no TCGdex USD listing was available. Based on era/rarity context from knowledge excerpts.",
  "sources": {
    "rag": {
      "source_ids": ["pricing-liquidity-caveats", "promo-thin-market-notes"],
      "unavailable": false
    },
    "llm": {
      "notes": "Thin promo market; wide uncertainty band."
    },
    "mcp_listing": null
  },
  "price_source": "ai",
  "disclaimer_key": "agent.disclaimer.listing_estimate",
  "confidence": 0.45
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `value_usd` | yes | Non-negative number; USD only |
| `currency` | yes | Always `"USD"` |
| `summary` | yes | Brief; must not sound like a live marketplace quote |
| `sources.rag` | yes | Real `source_id`s or `{ "source_ids": [], "unavailable": true }` |
| `sources.llm` | no | Short inference notes |
| `sources.mcp_listing` | yes | Always `null` on success (listing was confirmed empty) |
| `price_source` | yes | Always `"ai"` |
| `disclaimer_key` | yes | Use `agent.disclaimer.listing_estimate` |
| `confidence` | no | Optional 0–1; keep low when comps are sparse |

### Hard constraints

- If MCP shows a usable USD listing → refuse (`LISTING_EXISTS`); never finish with an AI price that would override it.
- Do **not** invent RAG `source_id`s.
- Do **not** output or require a `condition_code`.
- Do **not** claim the number is TCGplayer Market Price, Cardmarket trend, or official appraisal.
- UI will show an AI badge; your `summary` must stay compatible with that honesty.

### Degradation

| Situation | Behavior |
| --- | --- |
| Listing exists on MCP | Structured error `LISTING_EXISTS` |
| RAG empty / timeout | Finish with `sources.rag.unavailable: true` if estimate still honest |
| No basis for any number | Structured error; do not fabricate a confident price |

---

## Task-specific rules

- Scope is **printing market slot**, not owned-copy grade adjustment.
- Prefer comparable era / rarity / liquidity caveats from RAG over inventing sales history.
- Orchestrator should only invoke this after Web confirmed empty listing; still re-check with MCP.
