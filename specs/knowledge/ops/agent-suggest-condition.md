---
title: agent suggest_condition ops
type: ops-lesson
status: active
as_of: 2026-08-10
tags:
  - agent
  - vision
  - condition
  - testing
related_spec: specs/test-strategy.md
related:
  - ../../../test-cards/condition-gold.json
  - ../../../test-cards/exemplars/manifest.json
  - ../../adr/ADR-017-condition-gold-neighbor-tolerance.md
  - ../../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md
  - ../../adr/ADR-021-structural-damage-scan-hp-dmg-boundary.md
  - ../../adr/ADR-025-stratified-held-out-condition-gate.md
  - ../../agent/train-by-exemplars.md
  - ./train-exemplars.md
  - testing/test-cards-pack.md
  - testing/exemplars-training-findings.md
---

# agent suggest_condition ops

## Summary
`poketrade-agent` exposes `POST /v1/tasks/suggest_condition` for M09 (Agent C4). It resizes the photo with `sharp` (long edge 1024, JPEG q85), sends it to the Qwen VL model, and returns a five-grade `condition_code` (`NM|LP|MP|HP|DMG`) plus a rationale and `disclaimer_key: agent.disclaimer.condition_suggestion`. It requires `QWEN_VL_MODEL` (a vision model) — `QWEN_CHAT_MODEL` alone returns empty/zero clues.

Since AGT-COND-002, the prompt is **few-shot**: `grading-exemplars.ts` injects labeled reference photos as alternating user/assistant turns before the user's photo (ADR-019). Selection is driven by the offline **AGT-QUAL-001** job (`npm run train:exemplars` → `selected-exemplars.json`); if that config is absent the loader falls back to `origin=grading` (one per grade by default via `GRADING_EXEMPLARS_PER_GRADE`). The **50 held-out** cards (`exemplars-split.json`, 10/tier) are the `suggest_condition` generalization gate (`smoke:m09`); `smoke:grading` leave-one-out covers the 10 `origin=grading` photos; `smoke:exemplars` is the 150 tuning-pool signal.

Since 2026-08-10, the prompt carries an explicit **structural-damage scan** + a tightened **HP/DMG boundary rule** (ADR-021): the model must look for crease, layer separation/delamination, peeling corners, staining, and structural compromise; any of those → DMG (or HP for a single light crease); "structural integrity compromised" in the rationale forces DMG. This moved DMG-001 from MP (missed the crease) to HP (now perceives the crease).

## Evidence
- Live record run against all 14 `test-cards/` (2026-08-09): every call returned a valid code with non-empty rationale; latencies 0.95–1.99s (P95 ~1.5s), well under the 20s budget.
- With the product-owner gold labels (3 `NM`, 11 `LP`), `smoke:m09` passed 14/14 (100%), core 5/5.
- After few-shot exemplars (2026-08-10): `smoke:m09` still 14/14 (100%), p95 ~9.9s; `smoke:grading` 8/10 (80%) leave-one-out, p95 ~19s. DMG photos still read MP (front-photo limitation).
- After structural-damage scan + per_grade=2 + unified pack (2026-08-10): `smoke:grading` 9/10 (90%), p95 ~2.6s. DMG-001 now HP (was MP); DMG-002 still MP (delamination not perceived). `qwen-vl-max` gave the same reads as `qwen-vl-plus` at higher cost — not worth switching.

## Lesson / guidance
- Point the M09 closed-loop and §7.6 Condition smoke at the **50 held-out** (`exemplars-split.json`); fall back to `condition-gold.json` (14, LP/NM only) only when the split is absent. Do not load these binaries in default CI.
- A VL model is mandatory — never fall back to a text-only chat model for `suggest_condition` (it accepts `image_url` but returns confidence 0 / empty).
- **Prompt size:** never put the raw base64 `image_ref` into the orchestrator text JSON — the image is already attached as multimodal content. Use a placeholder (`image_ref: "<image attached>"`). Embedding the data URL blew past the model input limit (`400 Range of input length should be [1, 129024]`) and surfaced as UI「暂时无法根据照片建议品相」.
- The smoke is a **usability** gate with neighbor-grade tolerance (ADR-017), not an exact-match correctness gate; review sample rationales when labels change.
- Replacing the photo is a new request; each run stands alone — do not cache a previous suggestion across uploads.
- Few-shot exemplars raise per-call cost/latency. Selection is offline (AGT-QUAL-001); runtime only loads `selected-exemplars.json`. If the pack/config is absent, the handler degrades to the text-only rubric.
- **DMG is the weakest tier**: deep creases / layer separation / delamination are not reliably perceived from a single front photo by `qwen-vl-plus` or `qwen-vl-max`. The structural-damage scan now catches **creases** (→HP) but **delamination/peeling** still reads as HP/MP. Forced checklist rationales over-grade conservatively (MP→LP) — do not reintroduce. Accept HP + manual override for hard DMG fronts (ADR-021).
- Own-edit UX: when suggest fails, AI notice must not claim success — use `own.aiNoticeUploaded` / neutral copy; keep the red error separate; align notice box with photo + condition columns.

## Links
- [`specs/test-strategy.md`](../../test-strategy.md) §7.6
- NFR plan: [`specs/agent/train-by-exemplars.md`](../../agent/train-by-exemplars.md) (AGT-QUAL-001)
- M09 acceptance: `npm run smoke:m09` (50 held-out)
- Exemplar calibration: `npm run smoke:grading` · `npm run smoke:exemplars`
- Offline job: `npm run train:exemplars`
