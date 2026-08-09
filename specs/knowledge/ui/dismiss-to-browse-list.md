# Dismiss card / own-edit to browse list (not history.back)

## Fact
Detail panels dismiss via **stashed list URL** (`mypoke.lastListUrl`), not `history.back()`.

Stashable list surfaces: **catalog / search / set** (filters kept) **and** **binder / want** (collection lists).

## Why
Stack after own save is often `catalog → card → own → card` (success “返回卡片详情”). `router.back()` then reopens **加入已有**, which looks like a broken close.

Binder journey is similar: `binder → my card → no-longer-owned → previous success → official card`. Close must restore **我的卡册**, not fall back to 官方全集.

## Behavior
| Surface | Close / Escape / Cancel | Success primary |
| --- | --- | --- |
| Official card | Prior list URL (catalog/search/set **or** binder/want) | — |
| Own edit (from official) | Prior browse list (filters kept) | Card detail (ADR-005) |
| Own edit (from binder / `copyId`) | `/binder` | Card detail |
| Previous create (from official 「有过」) | Prior browse list | Card detail |
| Previous create (from 「不再拥有」 / `fromOwned`) | `/binder` (stash binder on enter) | Card detail → then close → binder |
| Own / previous success secondary | Binder / previous tab / want | — |

Stash on list tile click (`stashCurrentBrowseUrl`). For binder→不再拥有, also stash `/binder` when opening previous create with `fromOwned`. Resolve with `resolveBrowseReturnPath`.

## Related
- APP-PRNT-001 · APP-OWN-001 · APP-PREV-001 · APP-BIND-002
- `src/lib/auth/last-list-url.ts`
