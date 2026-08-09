# ADR-017: Condition gold labels with neighbor-grade tolerance

## Status
Accepted

## Context
M09 adds `suggest_condition` (Agent C4) and needs an opt-in Live smoke (`smoke:m09`) to confirm the Agent is actually usable before WebApp integration, mirroring the M08 Vision smoke pattern. Condition grading from a single photo is inherently fuzzy: a card that is a clear `LP` may legitimately be argued as `NM` or `MP` by different graders, and the VL model can land one step off without being "wrong".

A hard exact-match gate would either (a) force over-fitting the prompt to the gold set, or (b) flake on legitimate neighbor-grade answers, making the smoke useless as a usability signal rather than a correctness gate.

## Decision
Adopt a **neighbor-grade tolerance** policy for `smoke:m09`:

- Gold labels live in `test-cards/condition-gold.json` with one `expectedConditionCode` per card (`NM|LP|MP|HP|DMG`).
- A card "hits" when the Agent's `condition_code` equals `expectedConditionCode` **or** equals an adjacent grade per a fixed neighbor map:
  - `NM ↔ LP`, `LP ↔ NM/MP`, `MP ↔ LP/HP`, `HP ↔ MP/DMG`, `DMG ↔ HP`
- Tolerance is opt-in per card via `acceptNeighbor` (default true); the pass criteria (`fullPackMinHitRate ≥ 70%`, `smokeCore 100%`, P95 ≤ 20s) stay.
- The smoke is opt-in (not default CI); it does not red a PR on model drift.

## Rationale
- Condition grading is a spectrum, not a discrete truth; exact-match would over-constrain the model and misrepresent real usability.
- Neighbor tolerance matches how collectors actually disagree (±1 grade), so the gate measures "is the Agent in the right ballpark" rather than "is it perfectly exact".
- Keeps the M08-style separation: CI stays stub/fixture-only; Live quality lives in the opt-in smoke with a documented, reproducible threshold.

## Consequences
- `smoke:m09` is a usability gate, not a correctness guarantee; product owner still reviews sample rationales.
- Adding a new grade or changing the neighbor map requires editing `condition-gold.json` only.
- The same tolerance shape can be reused for future condition-related evals without re-deciding.

## Date
2026-08-09
