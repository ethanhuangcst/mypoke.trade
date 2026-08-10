---
title: User image storage (deployability)
type: ops-lesson
status: active
as_of: 2026-08-10
tags:
  - uploads
  - deploy
  - storage
related_spec: specs/adr/ADR-029-no-local-disk-user-images.md
related:
  - adr/ADR-009-avatar-db-blob.md
  - adr/ADR-018-custom-copy-photo-local-filesystem.md
  - ops/avatar-db-blob.md
  - ops/agent-image-search.md
---

# User image storage (deployability)

## Summary

For deployable hosts (ephemeral disks, multi-instance Web), **do not persist user-uploaded images on the app server local filesystem**. Prefer object storage or App DB blobs; keep vision-only uploads in memory for the request.

## Evidence

| Path | Implementation | Where bytes live |
| --- | --- | --- |
| 图片找卡 | `POST /api/search/image` | Memory → `data:` URL to Agent; UI preview in `sessionStorage` only |
| 建议品相 | `POST /api/agent/suggest-condition` | Same ephemeral pattern |
| Avatar | ADR-009 | App Postgres `bytea` via `/api/auth/avatar/{userId}` |
| Owned custom photo | ADR-018 helper `storeCustomCopyPhoto` | **Today:** `public/uploads/copies/{userId}/{uuid}.jpg` — **debt** per ADR-029 |

## Lesson / guidance

1. **Policy (ADR-029):** no new durable writes under `public/uploads/` / `.data/` for user media.
2. **Ephemeral vision** is the right default for find-by-image and suggest-condition — do not “fix” by saving search uploads to disk.
3. **Durable media** needs a shared backend (object store preferred for copy photos; DB blob already used for small avatars).
4. Migration target for copy photos: swap the storage helper behind the same `custom_image_url` / upload API contract so UI and AC stay stable.
5. Never commit upload binaries; treat any leftover local files as disposable until backfill.

## Links

- [ADR-029](../../adr/ADR-029-no-local-disk-user-images.md) — policy
- [ADR-018](../../adr/ADR-018-custom-copy-photo-local-filesystem.md) — superseded local-FS choice
- [ADR-009](../../adr/ADR-009-avatar-db-blob.md) · [ops/avatar-db-blob.md](./avatar-db-blob.md)
- [ops/agent-image-search.md](./agent-image-search.md)
