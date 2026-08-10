# Ops: M11 AI listing estimate + corpus v2

## Commands

```bash
npm run rag:verify-corpus   # §4 source_id + frontmatter gate
npm run rag:index           # embed in batches of ≤10 (DashScope limit)
npm run smoke:m11           # LISTING_EXISTS · AI fill · listing_estimate retrieve
npm run smoke:grading       # COND-002 leave-one-out
npm run smoke:m09           # held-out generalization
```

## Gotchas

- DashScope embedding rejects batches larger than **10**; `embedTexts` chunks automatically (`RAG_EMBED_BATCH_SIZE`, default 10).
- `estimate_listing` and `valuate` share TCGdex + RAG but **different** finish schemas / disclaimers / UI slots.
- Catalog tiles and official card both use `CatalogPriceSlot` with `sourceStyle="mark"`: AI prices show the navy **AI** pill (same as own-edit), not `· AI估值`. TCGdex still shows `· TCGdex`. Failures keep `catalog.priceUnavailable` and expose an explicit retry control.
- Agent/RAG background PIDs from `make up` can die silently after boot — check `curl :3101/health` / `:3102/health` before Live smokes.
- `pokeRagRetrieve` takes optional `conditionCode` (required for valuation; omitted for `listing_estimate`).
- Card-grid unit tests with `priceUsd: null` may show `Estimating…` while AI fill runs — assert `/^USD —/` rather than exact `USD —`.
