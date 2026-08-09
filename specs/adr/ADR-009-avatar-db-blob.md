# ADR-009: Avatar bytes in App Postgres (processed WebP)

## Status
Accepted

## Context
Registration accepts an optional avatar. The first implementation wrote files under `.data/avatars` and stored only `avatar_url`. That breaks multi-instance deploys (no shared disk), is easy to lose on ephemeral hosts, and leaves oversized originals on disk.

Alternatives considered: keep local disk, object storage (R2/S3), or store processed bytes in App Postgres.

## Decision
1. Persist processed avatar bytes on `users` as `bytea` (`avatar_data`) with `avatar_content_type`.
2. On upload: validate MIME/size → EXIF rotate → square cover resize to **192×192** → encode **WebP** (q=80, effort=4) → store.
3. Serve via `GET /api/auth/avatar/{userId}`; `avatar_url` remains that stable path (no file extension).
4. Do not read or write `.data/avatars` (or any local avatar directory).

## Rationale
- App DB is already required for auth (ADR-008); small WebP blobs (~tens of KB) fit MVP scale.
- No shared filesystem or extra object-store ops for early stages.
- Resize + WebP keeps clarity for 40–64px UI while bounding DB growth.

## Consequences
- Web depends on `sharp` (native) for ingest.
- Migrations must add `avatar_data` / `avatar_content_type` on the same App DB Next uses.
- Pre-existing files under `.data/avatars` are ignored; users without `avatar_data` must re-upload.
- Very large user bases may later move blobs to object storage without changing the public URL shape.

## Date
2026-08-09
