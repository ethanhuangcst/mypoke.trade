# Want list: one-click add (M04)

## Fact
Want add is a single click on the official card (no condition form). API body: `{ tcgdexCardId, status: "wanted" }`. Partial unique index enforces one wanted row per user+printing; duplicates return `409` + `want.error.alreadyExists`.

## Success UX
ADR-004: pink `success-msg--wish`, primary → card detail, secondary → `/want`.

## Out of M04
Tile actions「不再想要」/「已经拥有」and acquire-clears-want are M07 (APP-WANT-003).

## Related
- APP-WANT-001 · APP-WANT-002
- `src/lib/collection/service.ts` (`createWantedCopy`)
