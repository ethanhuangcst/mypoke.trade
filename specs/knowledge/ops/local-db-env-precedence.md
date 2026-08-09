# Local DB env precedence (Web + Drizzle)

## Fact
Next.js loads env in this order for local development: `.env` then `.env.local` (later wins). This repo’s committed `.env.example` / local `.env` default to Docker Compose (`postgresql://mypoke:mypoke@127.0.0.1:5432/mypoke`). A developer `.env.local` may point at a remote Postgres instead.

## Ops lesson (M02)
- `make db-up` only starts Compose Postgres.
- `npm run db:migrate` / `drizzle-kit migrate` use `DATABASE_URL` from the **current shell environment**. If you only migrate Compose while the app reads `.env.local`, the app hits a DB with no `users` / `sessions` tables (`relation "users" does not exist`).
- Before auth smoke/e2e: migrate the database that the running Next process actually uses (export vars from `.env.local` when present, then `npm run db:migrate`).
- Vitest setup must **overwrite** keys from later files (`.env` then `.env.local`) so integration tests share the app DB. A first-wins loader silently pointed tests at Compose while the app used `.env.local` (fixed in M03).
- When schema changes land, migrate **both** targets if they differ: Compose (`DATABASE_URL=postgresql://mypoke:mypoke@127.0.0.1:5432/mypoke npm run db:migrate`) and the app DB (`make db-migrate` with `.env.local` sourced).

## Related
- [`ADR-008`](../../adr/ADR-008-opaque-db-sessions.md)
- [`docker-compose.yml`](../../../docker-compose.yml)
