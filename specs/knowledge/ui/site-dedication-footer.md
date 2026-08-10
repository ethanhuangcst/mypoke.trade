---
title: Site dedication footer
type: design-direction
status: active
as_of: 2026-08-10
tags:
  - ui
  - chrome
related_spec: specs/ui-guideline.md
related:
  - knowledge/ui/control-chrome-locale.md
---

# Site dedication footer

Quiet inscription at the bottom of `.screen-frame`.

## Summary

Fixed English line **For my son, Aidan** (key `footer.dedication`, same string in zh-CN / ja / en — intentionally not translated). Visual: soft cloud tray + micro Poké Ball rule + Fredoka navy line. Prototype `21-site-dedication-footer.html`.

## Guidance

- Do not add locale subtitle rows or marketing links.
- Keep the dedication quieter than the header wordmark.
- Wire via layout chrome (`AppFooter`), not per-page markup.
- Also show on `/readme` (same `AppFooter` chrome as the rest of the app; readme still has its own docfoot above).
