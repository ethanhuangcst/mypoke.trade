# ADR-014: New image upload clears prior search while recognizing

## Status
Accepted

## Context
After a successful image search, query + filters + results stay visible with the recognize panel (ADR-013). Uploading a **second** photo shows「正在识别中」while the **previous** card’s search state remains, which confuses users about which photo the results belong to.

## Decision
When the user starts a new「图片找卡」upload (phase → loading):

1. Clear the prior recognize session.
2. Clear the search box, reset filters to defaults, and clear results (same as dismiss, except the new upload/loading UI stays).
3. Apply new clues / auto-search only after the new recognition succeeds.

## Rationale
- Loading state must not share identity with the previous printing’s results
- Rejected: keep old results until the new finish (stale grid during wait)

## Consequences
- `ImageSearchUpload` exposes `onRecognizeStart`; Search/Catalog parents clear query state
- E2E: second upload while delayed → empty query/results during loading
- Complements ADR-013 (dismiss clear); does not change auto-search-on-success

## Date
2026-08-09
