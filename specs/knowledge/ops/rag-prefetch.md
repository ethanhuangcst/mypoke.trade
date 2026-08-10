# RAG prefetch (M10)

## Goal

Warm `poke-rag` retrieve for a card so a follow-up valuation is cache-fast,
without blocking the card detail response.

## Components

| Layer | File | Role |
| --- | --- | --- |
| RAG cache | `apps/rag/src/cache.ts` | in-process TTL `Map`; key includes card id, purpose, condition, print lang, UI locale |
| RAG retrieve | `apps/rag/src/retrieve.ts` | cache-first; hit returns `cacheHit:true` without embedding |
| RAG endpoint | `apps/rag/src/server.ts` `POST /v1/prefetch` | calls `retrieveChunks` (writes cache), always 200, swallows errors |
| Web client | `src/lib/rag/client.ts` `pokeRagPrefetch` | `POST {RAG_BASE_URL}/v1/prefetch`, `AbortSignal.timeout(3000)`, fire-and-forget |
| Web BFF | `src/app/api/cards/[id]/route.ts` | `after(() => pokeRagPrefetch(...))` after building the card response |

## Env

| Variable | Where | Default |
| --- | --- | --- |
| `RAG_BASE_URL` + `RAG_SERVICE_TOKEN` | Web → RAG prefetch | — |
| `RAG_CACHE_TTL_MS` | RAG cache TTL | 300000 (5 min) |

## Verify

- `apps/rag/src/cache.test.ts` + `retrieve.test.ts`: hit short-circuits embedding; miss writes cache; TTL expiry; condition-agnostic fallback from prefetch.
- `src/app/api/cards/[id]/route.test.ts`: response returns without waiting on prefetch; `pokeRagPrefetch` invoked via `after`.
- `e2e/m10-prefetch.spec.ts`: open a card, assert detail + price visible (not blocked by prefetch).
- Live: `npm run smoke:m10` path A — card detail fast, then `/v1/retrieve` reports `cacheHit:true`.

## Notes

- Cache is per-process (single `poke-rag` instance in the MVP). A restart or a
  second instance loses the warm entry → next call is a normal miss. Swap to
  Redis with the same key shape if `poke-rag` is horizontally scaled (ADR-026).
- Prefetch is best-effort: any failure (RAG down, timeout, auth error) is
  swallowed and never surfaces to the card detail response.
- **Condition-agnostic fallback:** browse prefetch usually has no `conditionCode`,
  while valuate retrieve includes one (e.g. `LP`). Exact keys would miss.
  `retrieveChunks` therefore, on a condition-specific miss, also reads the
  condition-less key and promotes it. Without this, smoke path A stays
  `cacheHit:false` even after a successful prefetch.
