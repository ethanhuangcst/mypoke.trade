# ADR-018: Custom copy photo stored on local filesystem with existing DB column

## Status
Superseded by [ADR-029](./ADR-029-no-local-disk-user-images.md) (local FS no longer the preferred durable store for user images)

## Context
M09 lets a collector upload, replace, or restore a custom photo for an **owned copy**. The photo is shown only in that user's "My binder" / "Previously owned" surfaces; official card views always show the official TCGdex image. The DB already had a `card_copies.custom_image_url` column (added earlier for this purpose), but there was no storage path for the binary.

Alternatives considered:
- Blob storage / CDN (R2, S3) — adds a dependency and credentials for an MVP that runs locally.
- Inline data URL in the DB — bloats the row and re-sends large base64 on every list fetch.
- Local filesystem under `public/` — served directly by Next, no extra service, good enough for MVP.

## Decision
Store custom copy photos on the **local filesystem** under `public/uploads/copies/{userId}/{uuid}.jpg`:

- Upload endpoint `POST /api/me/copies/upload-image` accepts multipart, resizes via `sharp` (long edge 1024, JPEG q85), writes the file, and returns the public URL path.
- The URL is persisted in `card_copies.custom_image_url` (existing column) on create/patch.
- "Restore official" sets `custom_image_url = null`; the UI falls back to the official TCGdex image.
- Files are user-scoped by directory; the URL is the source of truth (no separate file manifest).

## Rationale
- Reuses the existing DB column — no schema migration, no new storage abstraction.
- `sharp` resize is already used for the image-search and suggest-condition BFF routes, so the pipeline is consistent.
- Local FS is sufficient for the MVP's single-machine deployment; a future CDN/blob migration only changes the storage helper, not the schema or UI contract.

## Consequences
- Photos are not durable across a server re-image or multi-node deploy; a future task should swap `storeCustomCopyPhoto` for a blob backend behind the same interface.
- `public/uploads/` must be writable by the process and excluded from version control (gitignored).
- The URL path is publicly guessable but user-scoped; no auth is enforced on the static file itself (acceptable for MVP since photos are of the user's own cards and carry no PII beyond the card image).

## Date
2026-08-09
