---
title: Avatar DB blob ingest
type: ops-lesson
status: active
as_of: 2026-08-09
tags:
  - auth
  - avatar
  - sharp
related_spec: specs/app/app-ac.md
related:
  - adr/ADR-009-avatar-db-blob.md
---

# Avatar DB blob ingest

## Summary
User avatars are processed with `sharp` and stored as WebP `bytea` on `users`. Code never reads or writes `.data/avatars`.

## Pipeline
1. Accept JPEG / PNG / WebP / GIF (max **2 MiB** raw).
2. Rotate via EXIF, cover-resize to **192×192**, encode WebP q=80 effort=4.
3. Persist `avatar_data`, `avatar_content_type=image/webp`, `avatar_url=/api/auth/avatar/{userId}`.
4. Serve bytes from Postgres on that GET route only.

## Ops
- Apply App DB migration (`avatar_data`, `avatar_content_type`) to the same `DATABASE_URL` Next uses.
- Ensure `sharp` installs on the Web host (native binaries).
- Safe to delete local `.data/avatars` directories; they are unused.
