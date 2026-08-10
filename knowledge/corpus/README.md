# Poke-RAG corpus

Git source of truth for offline ingest into poke-rag (see `specs/rag/rag-design.md`).

Build index from repo root:

```bash
make db-rag-up
npm run rag:index
```

## Status by milestone

| 期 | 语料范围 |
| --- | --- |
| **M06** | 最小自写集：`condition/self-tcgplayer-five-grade-map` · `valuation/self-market-vs-listing` · `valuation/self-valuation-disclaimer` |
| **M11 · RAG-CORP-002** | 按 [`rag-design.md`](../../specs/rag/rag-design.md) §4.1–4.4 **补全全部约定 `source_id`**（自写缺口 + 经审核公开摘要），重建索引；支撑 `valuate` 与 `estimate_listing`。**不留语料产品债。** |

Schema: [`_schema.md`](./_schema.md) · AC: [`rag-ac.md`](../../specs/rag/rag-ac.md) RAG-CORP-001 / RAG-CORP-002
