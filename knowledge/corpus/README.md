# Poke-RAG corpus

Git source of truth for offline ingest into poke-rag (see `specs/rag/rag-design.md`).

Build index from repo root:

```bash
make db-rag-up
npm run rag:verify-corpus
npm run rag:index
```

## Status by milestone

| 期 | 语料范围 |
| --- | --- |
| **M06** | 最小自写集：`condition/self-tcgplayer-five-grade-map` · `valuation/self-market-vs-listing` · `valuation/self-valuation-disclaimer` |
| **M11 · RAG-CORP-002** | `corpus_version` **2**：rag-design §4.1–4.4 **全部约定 `source_id`**（自写 + 经审核公开摘要）；支撑 `valuate` 与 `estimate_listing`（retrieve purpose `listing_estimate`） |

Schema: [`_schema.md`](./_schema.md) · AC: [`rag-ac.md`](../../specs/rag/rag-ac.md) RAG-CORP-001 / RAG-CORP-002 · verify: `npm run rag:verify-corpus`
