# Condition codes (owned copies)

## Fact
Owned-copy condition is stored and exchanged as short codes: `NM | LP | MP | HP | DMG` (see `src/lib/collection/conditions.ts` and `condition_code` Postgres enum).

## Why not long labels
Requirement prose may say `near_mint` / “近未使用”. Those strings are **i18n source copy only** (`condition.nm`, …). API bodies and DB rows must use the short codes; Zod rejects `near_mint`.

## UI
Binder and own-edit show the short code plus the localized label/hint. Do not invent a second enum for “AI condition” until M09.

## Related
- APP-COND-001 · APP-OWN-001
- Agent `CONDITION_CODES` in `src/agent/types.ts`
