# Catalog card tile (list grid)

Updated: 2026-08-10

## Decision

List grids (official catalog, text search, and later binder/want/set that reuse the same tile) use a **4-up desktop / 2-up narrow** layout. Each tile shows **exactly four text lines** under the official art — not a single dense `Set · number` meta line.

## Contract

| Line | Content | i18n key / source |
| --- | --- | --- |
| 1 | Print name from the **active print pool** (`en` / `zh-tw` / `ja`) | `card.name` field (grid does not Agent-translate in M01) |
| 2 | Set | `catalog.setLine` — EN `Set: {name}`; zh-CN `系列: {name}`; ja `セット: {name}` |
| 3 | Collector number | `catalog.numberLine` — EN `No.: {number}`; zh-CN `卡号：{number}`; ja `番号：{number}` |
| 4 | USD snapshot | `catalog.price` / `catalog.priceUnavailable`; AI fill → compact navy **AI** mark (same as own-edit), not `· AI估值` |

`{number}` = `localId` when set official count is unknown; otherwise `localId/{setCardCountOfficial}` (e.g. `25/102`).

Tile `id` / link: English bare TCGdex id, or `zh-tw.{id}` / `ja.{id}` for non-English prints.

Rarity is **not** on the tile; filter chips own rarity.

Status tags (owned / previously owned / want) sit in a **foot strip under the price** when the collector is signed in: three fixed slots with icon disc + short i18n label; unlit slots stay muted but visible. Guests hide the strip. Mock: `19-catalog-status-tags.html`. See ui-guideline §4.2.

## CSS

- Desktop (≥960px): `grid-template-columns: repeat(4, minmax(0, 1fr))`
- Narrow: `repeat(2, …)`
- Classes: `.card-name`, `.card-set`, `.card-number`, `.card-price`

## References

- [`ui-guideline.md`](../../ui-guideline.md) §4.1 / §8
- [`print-language-pools.md`](./print-language-pools.md)
- Mockup: `ui-mockup/01-catalog.html`, `assets/mockup.css`
- Live: `src/components/catalog/CardGrid.tsx`
