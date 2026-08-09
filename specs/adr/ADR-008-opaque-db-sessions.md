# ADR-008: Opaque cookie sessions stored in Postgres

## Status
Accepted

## Context
M02 needs register / login / logout with protected binder/want routes and post-login return URLs. Alternatives included JWT-only cookies, iron-session sealed cookies, and server-side session rows.

## Decision
Use an opaque random session token in an httpOnly `mypoke_session` cookie. Persist `sha256(SESSION_SECRET:token)` in a `sessions` table (Drizzle + Postgres) with `expires_at`. Resolve the user via join on each authenticated request.

## Rationale
- Matches the logical model in `architecture.md` (`users` / `sessions`).
- Server-side revocation is trivial (delete row / logout).
- No JWT secret rotation complexity for MVP; cookie never carries PII claims.
- `SESSION_SECRET` peppers the token hash without encrypting large session blobs.

## Consequences
- Auth requires a reachable Postgres (local Compose or the URL in `.env.local`).
- Migrations must be applied to the **same** database Next.js loads (Next precedence: `.env.local` overrides `.env`).
- Password reset tokens remain a separate M10 concern.

## Date
2026-08-09
