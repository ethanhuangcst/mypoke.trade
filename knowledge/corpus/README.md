# Poke-RAG corpus

Git source of truth for offline ingest into poke-rag (see `specs/rag/rag-design.md`).

Build index from repo root:

```bash
make db-rag-up
npm run rag:index
```

M06 ships a minimal self-authored set under `condition/` and `valuation/`.
