# Dismiss card / own-edit to browse list (not history.back)

## Fact
Official card and owned-edit panels dismiss via **stashed browse URL** (`mypoke.lastListUrl`: catalog / search / set + query), not `history.back()`.

## Why
Stack after own save is often `catalog → card → own → card` (success “返回卡片详情”). `router.back()` then reopens **加入已有**, which looks like a broken close.

## Behavior
| Surface | Close / Escape / Cancel | Success primary |
| --- | --- | --- |
| Official card | Prior browse list (filters kept) | — |
| Own edit | Prior browse list (filters kept) | Card detail (ADR-005) |
| Own success secondary | Binder | — |

Stash on card-tile click (`stashCurrentBrowseUrl`). Resolve with `resolveBrowseReturnPath`.

## Related
- APP-PRNT-001 · APP-OWN-001
- `src/lib/auth/last-list-url.ts`
