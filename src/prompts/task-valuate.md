# Task: `valuate`

## Goal

Produce a **non-official reference valuation in USD** for an **owned copy**, using:

- The collector's **final** condition grade (input — do not change it)
- TCGdex USD market anchor (MCP)
- Optional Poke-RAG excerpts (pricing/condition semantics)
- Optional custom photo context

---

## Orchestrator input

| Field | Required | Description |
| --- | --- | --- |
| `tcgdex_card_id` | yes | Printing ID (e.g. `base1-4`) |
| `condition_code` | yes | User-final grade: `NM`, `LP`, `MP`, `HP`, or `DMG` |
| `image_ref` | no | Custom copy photo |
| `locale` | no | UI locale for **summary language** (`zh-CN` / `ja` / `en`). Currency stays USD. |
| `corpus_version` | no | Poke-RAG index version hint |

**Treat `condition_code` as a constant.** Your output must not instruct the UI to change it.

---

## Condition codes (input reference)

| Code | Meaning |
| --- | --- |
| `NM` | Near Mint |
| `LP` | Lightly Played |
| `MP` | Moderately Played |
| `HP` | Heavily Played |
| `DMG` | Damaged |

---

## Recommended approach

1. Call `tcgdex_get_card` for `tcgdex_card_id` — card identity and USD market fields with `updated_at`.
2. Call `poke_rag_retrieve` with `purpose: "valuation"`, the card id, and input `condition_code`. Topics may include `pricing.semantics`, `pricing.liquidity`, `condition.standard`, `valuation.disclaimer`.
3. If `image_ref` is present, you may re-inspect the photo for notable defects — **without** overriding input `condition_code`.
4. Reason about a fair reference value:
   - Prefer the TCGdex USD market anchor when present.
   - If MCP `price_usd` is null/absent and the orchestrator supplies an **`ai_listing_anchor`** (printing-level AI reference from `estimate_listing`), **start from that USD** and adjust for `condition_code`. Do **not** return `0` merely because MCP listing was empty.
5. Call `finish_valuation`.

If step 2 returns no chunks or times out, continue with MCP (or AI listing anchor) + LLM and set `sources.rag.unavailable: true`.

---

## Finish tool: `finish_valuation`

### Success payload

```json
{
  "value_usd": 142.5,
  "currency": "USD",
  "summary": "Reference estimate based on TCGdex market anchor for NM, adjusted to LP for visible corner wear.",
  "sources": {
    "mcp": {
      "card_id": "base1-4",
      "price_usd": 180.0,
      "updated_at": "2026-08-01T12:00:00Z"
    },
    "rag": {
      "source_ids": ["tcgplayer-market-price-help", "self-condition-price-independence"],
      "unavailable": false
    },
    "llm": {
      "notes": "Applied ~20% LP discount from NM anchor; low sale volume noted in RAG."
    }
  },
  "disclaimer_key": "agent.disclaimer.valuation",
  "confidence": 0.72
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `value_usd` | yes | Non-negative number; USD only |
| `currency` | yes | Always `"USD"` |
| `summary` | yes | Brief, non-official explanation **in the UI `locale` language** (`zh-CN` → 简体中文, `ja` → 日本語, `en` → English); no shop/platform official wording; keep codes `NM`/`LP`/… and USD figures as-is |
| `sources.mcp` | yes | Card id and anchor price metadata from `tcgdex_get_card` |
| `sources.rag` | yes | List real `source_id`s from retrieval, or `{ "source_ids": [], "unavailable": true }` |
| `sources.llm` | no | Short notes on adjustments |
| `disclaimer_key` | yes | Use `agent.disclaimer.valuation` |
| `confidence` | no | Optional 0–1 reflecting data quality |

### Degradation

| Situation | Behavior |
| --- | --- |
| MCP listing absent but `ai_listing_anchor` present | Use AI printing reference as baseline; adjust for condition; still non-official |
| MCP unavailable (card fetch failed) | Structured error; do not fabricate price |
| RAG empty / timeout | Finish with `sources.rag.unavailable: true` if MCP or AI listing anchor usable |
| No MCP listing and no AI listing anchor | Lower `confidence`; honest summary; avoid inventing a firm market quote |

---

## Task-specific rules

- Previously-owned and want-list copies are **not** valued by this task (orchestrator should not invoke it).
- Raw market semantics: "Market Price" reflects recent sales mix, not a guaranteed sale price.
- Japanese printing context: if RAG returns `condition.regional-ja` excerpts, use for nuance only; output grade remains input `condition_code`.
- MCP price / AI listing anchor is for a **printing-level** baseline (often near NM/market); explain condition adjustment in `summary` / `sources.llm`.
- Blog or shop coefficient excerpts in RAG are **non-binding** context only.
- **`summary` (and optional `sources.llm.notes`) MUST be in the request `locale` language.** Do not leave English prose when `locale` is `zh-CN` or `ja`.
- Do **not** output a different `condition_code` than the input.
- Do **not** invent RAG `source_id`s.
- Do **not** present the value as Pokémon Company, TCGplayer, or store official appraisal.