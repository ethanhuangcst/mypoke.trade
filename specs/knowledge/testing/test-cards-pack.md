---
title: test-cards photo pack
type: ops-lesson
status: active
as_of: 2026-08-09
tags:
  - testing
  - vision
  - fixtures
related_spec: specs/test-strategy.md
related:
  - ../../test-cards/README.md
---

# test-cards photo pack

## Summary
Fourteen real Pokémon card photos live under repo-root `test-cards/` for manual UX and opt-in Live vision/condition evals. Default CI stays on stub `image_ref`.

## Evidence
- Files: `IMG_4420.JPG`–`IMG_4433.JPG` (14)
- Capture class: iPhone JPEG ~3–4 MiB, ~4032×3024 (sample EXIF)

## Lesson / guidance
- Point M08/M09 closed-loop and §7.6 Vision/Condition smoke at this pack.
- Do not load these binaries in PR Vitest/Playwright by default.
- Inventory and policy: [`test-cards/README.md`](../../../test-cards/README.md); strategy: [`test-strategy.md`](../../test-strategy.md) §7.5.1.

## Links
- [`specs/test-strategy.md`](../../test-strategy.md)
