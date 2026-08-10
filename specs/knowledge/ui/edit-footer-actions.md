---
title: Edit footer actions (binder dock)
type: design-direction
status: active
as_of: 2026-08-10
tags:
  - ui
  - binder
  - i18n
related_spec: specs/ui-guideline.md
related:
  - knowledge/ui/catalog-card-tile.md
  - knowledge/ui/collection-detail-mockups.md
---

# Edit footer actions (binder dock)

Short labels on owned / previously owned edit footers, in a soft cloud tray shared with catalog status-tag chrome.

## Summary

Edit footers use one equal-width row of short i18n labels on a light cloud dock (~500px panel). Long phrases (“从我的卡册中移除”, “保存更改”) belong only in confirm dialogs / create-own primary save — not the dock pills.

## Surfaces

| Surface | Buttons (LTR) | Notes |
| --- | --- | --- |
| My card (`10`) | 保存 · 不再拥有 · 移除 · 取消 | `own.saveChanges` / `own.noLongerOwned` / `own.remove` / `own.cancel` |
| Previously owned view (`16`) | 保存 · 重新拥有 · 再次想要 · 移除 · 取消 | Keep **保存** so reason edits persist |
| Previously owned create | 取消 · 保存 | `previous.cancel` · `previous.save` |
| Own create (`06`) | 保存到我的卡册 · 取消 | Longer create label unchanged |

## Visual

- Panel width ~**500px** (`.card-panel--edit`)
- Footer: `.card-panel-actions--edit` — cloud gradient tray, one row, equal-width short pills (~0.76rem / 36px)
- Semantic button classes where useful: `btn-history` / `btn-owned` / `btn-wish` / `btn-danger`
- Confirm dialogs still use full `removeConfirm` copy; button label stays short 「移除」

## Lesson / guidance

- Confirm the dock in mockup (`20`) before product CSS — early 2×2 grids and ultra-compact docks both failed review.
- Aesthetic confirmation may omit a functional control; re-check product AC (e.g. view-mode reason **保存**) before shipping a 4-button-only view.
- Short dock labels via i18n keys; do not hard-code language in components. EN short for `noLongerOwned` is `Release` (fits four columns).

## Prototypes

- `specs/ui-mockup/20-edit-footer-actions.html` — design confirmation
- `10-copy-detail.html`, `16-previous-detail.html`
