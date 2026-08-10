# ADR-029: Do not persist user images on the app server local filesystem

## Status
Accepted — supersedes [ADR-018](./ADR-018-custom-copy-photo-local-filesystem.md) for **where binaries live** (URL/API contract may stay stable during migration)

## Context
Deployability (ephemeral hosts, multi-instance Web, container rebuilds, no shared volume) requires that **user-uploaded image binaries** not depend on the Web process local disk.

Current image paths diverge:

| Flow | Today | Durable? |
| --- | --- | --- |
| 图片找卡 / suggest_condition | Multipart → sharp in memory → `data:` URL to Agent | No server file (correct for ephemeral) |
| Avatar | App Postgres `bytea` ([ADR-009](./ADR-009-avatar-db-blob.md)) | Yes, shared with App DB |
| Owned-copy custom photo | `public/uploads/copies/{userId}/…` ([ADR-018](./ADR-018-custom-copy-photo-local-filesystem.md)) | **No** — lost on re-image; broken under multi-node |

ADR-018 chose local FS for M09 MVP speed and already noted blob migration as follow-up. Product direction for deployment: **avoid local directories as the source of truth for uploads.**

Alternatives for durable copy photos:
- Object storage / CDN (R2, S3, OSS) — preferred for ~100KB–1MB JPEGs and CDN delivery
- App DB `bytea` (same pattern as avatars) — OK only if kept small and list payloads do not inline the blob
- Keep local FS + shared volume — rejects the deployability goal

## Decision
1. **Policy:** New and migrated features must **not** write user-upload binaries under the app working tree (e.g. `public/uploads/`, `.data/`). Ephemeral in-request buffers and browser `sessionStorage` previews are allowed.
2. **Ephemeral vision** (image search, suggest-condition): keep the current BFF pattern — resize in memory, pass `image_ref` as data URL to Agent; do not invent a disk cache for these.
3. **Avatars:** keep ADR-009 (DB blob + stable API URL).
4. **Owned-copy custom photos:** treat ADR-018 local FS as **tech debt**. Migrate `storeCustomCopyPhoto` to **object storage** (default) or a DB-blob path if size budgets stay avatar-like; preserve the public URL shape / `custom_image_url` contract where possible so UI and AC stay stable.
5. Do not commit upload binaries; keep any legacy local paths gitignored until migration deletes them.

## Rationale
- Local disk couples durability to a single host and complicates PaaS/container deploys.
- Image search already proves ephemeral uploads work without disk.
- Avatars already prove durable non-disk storage in this stack.
- Object storage fits copy-photo size and CDN better than stuffing large JPEGs into every list query.

## Consequences
- Until migration ships, production still has ADR-018 local files — document as known deploy debt.
- Migration work is a separate story (storage helper + env credentials + optional backfill); not implied by this ADR alone.
- Static `/uploads/...` without auth remains a security note until served via signed URLs or authenticated media routes.

## Date
2026-08-10
