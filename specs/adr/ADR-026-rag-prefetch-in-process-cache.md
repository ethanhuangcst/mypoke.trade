# ADR-026: RAG prefetch in-process TTL cache

## Status

Accepted

## Context

M10 adds a real RAG prefetch (demo path A / `AGT-RAG-001` "Browse prefetch
does not block BFF card detail"). When a user opens an official card, the Web
BFF should warm a RAG retrieve so that a follow-up valuation request is fast,
but the card detail HTTP response must **never** wait on vector search.

`poke-rag` is a single Node process (one instance per `apps/rag/src/server.ts`).
There is no shared cache layer in the MVP topology, and horizontal scaling of
the RAG service is out of M10 scope.

Alternatives considered:

1. **No cache, fire prefetch only** — prefetch warms nothing; the second
   retrieve still pays the embedding + pgvector cost. Defeats the purpose.
2. **Redis-backed cache** — correct for multi-instance, but adds a runtime
   dependency the MVP does not run, for a single-process service.
3. **In-process TTL `Map` keyed by retrieve inputs** — zero new deps, fits the
   single-process model, TTL bounds memory, and can be swapped for Redis later
   if scaling is introduced.

## Decision

Use an **in-process TTL cache** in `poke-rag` (`apps/rag/src/cache.ts`):

- Key: `rag:cache:{tcgdexCardId}:{purpose}:{conditionCode|""}:{printLang|""}:{uiLocale|""}`.
- Value: `{ value, expiresAt }` stored in a `Map`; TTL from `RAG_CACHE_TTL_MS`
  (default 5 min).
- `retrieveChunks` checks the cache before embedding; on hit it returns
  `{ chunks, corpusVersion, cacheHit:true }` without re-embedding. On miss it
  runs vector search, writes the cache, and returns `cacheHit:false`.
- `POST /v1/prefetch` calls `retrieveChunks` (which writes the cache) and
  always returns 200, swallowing errors so the caller's fire-and-forget
  contract holds.

The Web BFF schedules prefetch with Next.js `after()` (`src/app/api/cards/[id]/route.ts`)
via `pokeRagPrefetch` (`src/lib/rag/client.ts`), which uses
`AbortSignal.timeout(3000)` and swallows errors. The card detail response
returns as soon as `getCard` resolves; prefetch runs after the response is
flushed.

## Rationale

For a single-process RAG service, an in-process `Map` is the cheapest cache
that actually warms the second call, with no new operational dependency. The
TTL bounds memory and limits stale-valuation exposure. The cache key includes
all retrieve inputs (card id, purpose, condition, print language, UI locale)
so a prefetch for one card never poisons a different card/condition/locale
combination. Redis is deliberately deferred: the moment `poke-rag` runs more
than one instance, the key shape and read/write helpers can be repointed to
Redis without touching callers.

## Consequences

- **Positive:** second retrieve for the same card is cache-fast and skips
  embedding; card detail latency is unaffected by prefetch.
- **Negative:** cache is per-process; a restart or a second instance loses the
  warm entry (the next call is a normal miss). No cross-instance invalidation.
- **Contract:** `retrieveChunks` response gains `cacheHit:boolean`; callers
  that assert on the field must tolerate both values.
- **Follow-up:** if `poke-rag` is horizontally scaled, replace the in-process
  `Map` with Redis using the same key shape and `readCache`/`writeCache`
  signatures — tracked as an M11+ ops task, not in M10.

## Date

2026-08-10
