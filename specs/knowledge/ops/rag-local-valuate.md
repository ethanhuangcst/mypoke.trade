# Local poke-rag + valuate (M06)

## Process

From repo root:

1. `make db-up` — App Postgres `:5432`
2. `make db-rag-up` — RAG Postgres pgvector `:5433`
3. `npm run rag:index` — embed `knowledge/corpus` → RAG DB (needs `QWEN_API_KEY` + `QWEN_EMBED_MODEL`)
4. `npm run rag` / `npm run agent` / `npm run dev` — or `make up`

## Env split

| Variable | Where |
| --- | --- |
| `QWEN_*` chat | Agent |
| `QWEN_*` + `QWEN_EMBED_MODEL` | RAG (and index job) |
| `RAG_DATABASE_URL` | RAG / index job |
| `RAG_BASE_URL` + `RAG_SERVICE_TOKEN` | Agent → RAG |
| `AGENT_BASE_URL` + `AGENT_SERVICE_TOKEN` | Web → Agent |

## Valuate short path

`tcgdex_get_card` → `POST /v1/retrieve` → one DashScope Chat → `finish_valuation`.  
UI: OwnEdit after condition → `POST /api/agent/valuate`; save may omit valuation.

## Summary locale

`summary` (and optional `sources.llm.notes`) must match request `locale` (`zh-CN` / `ja` / `en`). Chrome labels are next-intl; free-text from the LLM is not.

- Prompt: `summaryLocaleInstruction` in the valuate user message.
- Fallback: if locale is `zh-CN`/`ja` and `looksPrimarilyLatin(summary)`, run `runTranslate` on those fields before returning.
- Smoke: `smoke:m06` asserts zh-CN summary is not Latin-majority.

## App DB note

`valuations` lives on the **App** Postgres (`DATABASE_URL` / Drizzle). Migrate the same DB Next uses (`.env` then `.env.local` later-wins):

```bash
make db-migrate
```

If local Compose App Postgres is used for some runs, migrate that instance too.

## Smoke

```bash
make db-rag-up && npm run rag:index
make db-migrate
make up
npm run smoke:m06
```
