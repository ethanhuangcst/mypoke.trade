# Test cards (real photos)

Fourteen physical Pokémon TCG card photos for **manual / opt-in Live** testing of image-heavy flows (M08 `image_search`, M09 suggest condition + photo valuate). Not used by default CI (fixture-only).

## Inventory

| File | Notes |
| --- | --- |
| `IMG_4420.JPG` … `IMG_4433.JPG` | 14 JPEGs, consecutive iPhone capture names |

Typical capture (example `IMG_4420.JPG`): Apple iPhone 15 Pro, ~4032×3024, EXIF orientation present. File sizes ~3–4 MiB each.

## Intended use

| Flow | How |
| --- | --- |
| Manual UX | Upload from this folder in search (以图搜) or own-edit custom photo |
| Opt-in eval | Vision / condition smoke inputs — see [`specs/test-strategy.md`](../specs/test-strategy.md) §7.6 |
| Closed-loop | Real Agent + VL when validating M08/M09 — not stub |

Do **not** wire these into PR Vitest/Playwright by default (cost, non-determinism, large binaries on every CI run). Prefer stub `image_ref` in unit/E2E; use this pack for Live smoke and human checks.

## License / privacy

Photos are project test assets of physical cards for development only. Do not treat as a public media CDN; avoid shipping into production user-facing bundles.
