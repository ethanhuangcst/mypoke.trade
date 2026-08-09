# Train poketrade-agent by exemplars

## Status

**Done** (2026-08-10) — product-confirmed complete as non-functional story **[AGT-QUAL-001](./agent-ac.md#agt-qual-001--以图样例离线训练与质量闸门非功能)**（[`requirement.md`](../requirement.md)「poketrade-agent」· [`story-mapping.md`](../story-mapping.md) QUAL 模块）。Phase 0–2 implemented and first training run published; Phase 3/4 remain optional follow-ups.

## Scope

Use the 200-card real-photo pool at [`test-cards/exemplars/`](../../test-cards/exemplars/README.md) to raise two accuracy bars:

- **M08 `image_search`** — extract structured clues (name, localId, setHint, printLanguage) from a card photo.
- **M09 `suggest_condition`** — suggest a TCGplayer-tier condition code (NM/LP/MP/HP/DMG) from a card photo.

"Train" here means **in-context few-shot learning (ICL)**, not fine-tuning. We consume the Qwen VL model via API and have no GPU or training pipeline (ADR-019). The mechanism is to inject labeled `(photo → answer)` pairs as alternating user/assistant turns before the user's photo, so the model calibrates against concrete examples. This is already in production for `suggest_condition` (ADR-019, 10 `origin=grading` photos); this spec extends it to `image_search` and scales it with the larger pool.

**Training is a background/offline job, not a UI flow.** Choosing which exemplars to inject, labeling exemplar gold, and measuring the accuracy lift all run out-of-band — via scripts/CI on a schedule, never triggered by a user in the UI. Production inference only **loads the pre-selected exemplar set** that the background job produced; there is no per-request training, no training UI, and no user-facing toggle. Users just upload a photo and get a result; whether exemplars were injected is invisible to them.

Related: **AGT-QUAL-001** · [ADR-019](../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md) · [ADR-023](../adr/ADR-023-few-shot-visual-exemplars-image-search.md) · [ADR-025](../adr/ADR-025-stratified-held-out-condition-gate.md) · [agent-ac.md](./agent-ac.md) (AGT-VISION-001, AGT-COND-001, AGT-QUAL-001) · [test-strategy.md](../test-strategy.md) §7.6 · [`ops/train-exemplars.md`](../knowledge/ops/train-exemplars.md) · [`test-cards/exemplars/manifest.json`](../../test-cards/exemplars/manifest.json)

---

## Background training job (architecture)

Training runs as an **offline background job**, decoupled from the request path and from any UI. The job selects which exemplars to inject and writes the result to a versioned config that production loads; it never trains on a user request and never exposes a training control in the UI.

```
┌────────────────────────┐       ┌─────────────────────────┐
│ Background training job │       │ Production inference     │
│ (offline, no UI)       │       │ (per request, no UI)     │
│                        │       │                         │
│ label exemplar gold     │       │ load selected-exemplars   │
│ evaluate exemplar sets │ ────► │ config (chosen by job)   │
│ pick best fixed set    │       │ inject as ICL turns       │
│ write selected.json    │       │ (invisible to user)      │
└────────────────────────┘       └─────────────────────────┘
```

**Job responsibilities (offline):**
1. **Label** exemplar gold for `image_search` (Phase 0) — map all 200 `origin=exemplars` to TCGdex clues, hand-verified; then stratified-split into 150 tune / 50 held-out (Phase 0.5).
2. **Evaluate** candidate exemplar sets by running the smokes (`smoke:m08`/`m09`/`grading`/`exemplars`) — `smoke:m09` (50 held-out) is the condition gate; `smoke:exemplars` (150 leave-one-out) is the tuning signal. The smokes are the job's eval harness, not a UI flow.
3. **Select** the best fixed exemplar set per task (stratified, deterministic) and write it to a versioned `selected-exemplars.json` (which files, per-grade counts).
4. **Publish** the delta vs the no-exemplar baseline into [`knowledge/testing/`](../knowledge/testing/) so the choice is reviewable.

**Run cadence:** on-demand script (`npm run train:exemplars`) and re-run on manifest/prompt/model change (CI job or scheduled). Not real-time; not user-triggered.

**Production contract:** the agent loaders (`grading-exemplars.ts`, new `image-search-exemplars.ts`) read `selected-exemplars.json` and inject only those files. If the config is absent (e.g. production without the dev pack), loaders return empty and the handler degrades to the text rubric / single-image baseline (ADR-019). No UI change, no feature flag in the UI.

**What never happens:** no training step on a user upload, no "training" button or toggle in the UI, no per-request exemplar search, no model weights written. Users upload a photo and get a result; the exemplar set behind it was chosen offline.

---

## 1. Why exemplars help

| Task | Today | Gap exemplars address |
| --- | --- | --- |
| `image_search` | Single VL call, zero exemplars (`readCardFromImage`) | Output format/scheme; hard cases — non-English prints (ja/fr/it/zh-tw), full-art vs bordered, promo stamps, `M1S`↔`SV1S` set-code confusion, `localId` denominator reading |
| `suggest_condition` | 5 exemplars (1 per grade, ADR-019) | Adjacent-tier boundary stability (NM↔LP, MP↔HP, HP↔DMG); DMG remains weakest (front-photo limit) |

ICL gives the model visual anchors for each answer class without any weight update. For `image_search` it also teaches the **output contract** (the `finish_image_search` clue shape) by example, which a text prompt alone conveys less reliably.

---

## 2. Two training tracks

### Track A — `image_search` few-shot exemplars (new)

Inject `(card photo → clues JSON)` exemplar pairs before the user's photo in `readCardFromImage`, mirroring how `suggest_condition` already injects `(photo → grade)` pairs.

**Prerequisite — exemplar clue gold.** Today `gold.json` carries gold clues only for the 14 `origin=card-search` cards, which are the **held-out identity eval set** and must not be used as exemplars. The 200 `origin=exemplars` cards are split into ~150 tuning pool (exemplar candidates) and ~50 held-out (10/tier, the `suggest_condition` gate, never `image_search` exemplars either). To make any tuning-pool card selectable as an `image_search` exemplar, the background job labels clue gold for all 200: map each to `{ tcgdexCardId, name, localId, setHint, printLanguage }` (semi-automated from TCGrader card title + set → TCGdex printing id, hand-verified). This is a one-time labeling pass; see §7 Phase 0. Selection injects only a few (token-budget-bound), picked from the 150 tuning pool.

**Selection (fixed, stratified).** Pick N (default 3) exemplars covering the hard-case axes:
- print language diversity (≥1 ja, ≥1 en, ≥1 fr/it/zh-tw)
- border style (bordered vs full-art)
- set-code confusion risk (≥1 `M1S`/`SV1S`-era)
- a promo/promo-stamp example

Keep N small: each exemplar adds one image to the call. Budget ≤ 4 images total (3 exemplars + 1 user) to stay under the `smoke:m08` P95 20s bar.

**Loader.** New `apps/agent/src/image-search-exemplars.ts`, mirroring `grading-exemplars.ts`: load `exemplars/manifest.json` + `exemplars-clue-gold.json`, filter to the files the background job selected (via `selected-exemplars.json`), resize each to a 512px JPEG thumbnail, cache data URLs in memory, never throw (absent → empty list → current single-image behavior).

**Prompt wiring.** `readCardFromImage` builds `[{system}, {user: exemplar1 photo + "Extract clues"}, {assistant: exemplar1 clues JSON}, … , {user: task prompt + user photo}]`. The task prompt (`src/prompts/task-image-search.md`) stays unchanged; exemplars prepend as ICL turns.

**Domain-gap caveat.** The 200 exemplars are TCGrader photos (clean front, plain background). Real user photos are iPhone shots in sleeves/on tables. Exemplars teach format/scheme and what to look for, but the recognition domain differs. Do not expect exemplars to close the domain gap; keep the text prompt robust and measure the delta before committing.

### Track B — `suggest_condition` scale-up

Keep the ADR-019 mechanism (inject `(photo → grade. note)` pairs) but draw from the **150 tuning pool** (the 200 split minus the 50 held-out gate) instead of only the 10 `origin=grading` cards, and allow more than one per grade. The 50 held-out (10/tier) is never an exemplar — it is the `suggest_condition` generalization gate (`smoke:m09`).

**Selection (fixed, stratified by wear signature).** Per grade, pick exemplars showing **distinct** wear signatures so the model sees variety, not near-duplicates:

| Grade | Wear signatures to cover |
| --- | --- |
| NM | clean modern full-art; clean bordered holo |
| LP | edge whitening; light holo scratches |
| MP | heavy whitening + scuffs; corner fraying |
| HP | heavy chipping; one crease (no tear/water/ink) |
| DMG | deep crease / layer separation; heavy stain / structural damage |

The 10 `origin=grading` cards already cover one signature per grade and stay the **default** (production loader keeps `origin === "grading"` filter when `selected-exemplars.json` is absent). The 150 tuning pool is used to **add a second exemplar per grade** when `GRADING_EXEMPLARS_PER_GRADE=2`, chosen for wear-signature diversity and disjoint from the first.

**Budget.** 1/grade = 6 images (5+1, today). 2/grade = 11 images — heavy. Cap total images per call at **≤ 8**: at 2/grade, drop to a 1.5/grade mix or shrink thumbnails further. Measure latency before defaulting 2/grade.

**Leave-one-out.** `smoke:grading` already excludes the card being graded. When the 150 tuning pool contributes exemplars, any card from the pool used as an exemplar must be excludable too; extend `exclude_exemplar_file` to handle pool files. The 50 held-out is never an exemplar, so it needs no exclusion logic.

---

## 3. Exemplar selection strategy

- **Stratified deterministic sampling.** Seed-fixed, stratified by (era × rarity × wear-signature), so selection is reproducible and reviewable. No per-request randomness in production (cacheable).
- **Stratified 150/50 split for condition; 14 are identity gate only.** The 14 `origin=card-search` cards are **never condition exemplars** — their condition is monotone (11 LP + 3 NM, no MP/HP/DMG), so they cannot gate `suggest_condition`. They only serve as the **`image_search` identity gate** (`smoke:m08`, via `gold.json`). The 10 `origin=grading` cards are exemplars + leave-one-out (`smoke:grading`). The 200 `origin=exemplars` cards are split **stratified by tier** into a ~150 tuning pool (exemplar candidates; leave-one-out is the tuning signal) and a ~50 held-out set (10 per tier, never exemplars, the **`suggest_condition` generalization gate**).
- **No retrieval at this scale.** A vector store is overkill for ≤200 photos (ADR-019 rationale). Revisit only if a fixed stratified set plateaus and per-request similarity clearly helps (Phase 3).
- **Configurable.** `GRADING_EXEMPLARS_PER_GRADE` (exists, max 2). Add `IMAGE_SEARCH_EXEMPLARS` (default 3, max ~5) and an opt-out (`0` → text-only / single-image baseline).

---

## 4. Evaluation

| Smoke | Set | Bar | Measures |
| --- | --- | --- | --- |
| `smoke:m08` | 14 `origin=card-search` (held-out, identity gold) | hit ≥70%, core 100%, P95 ≤20s | `image_search` clue/candidate accuracy, with vs without exemplars |
| `smoke:m09` | 50 held-out from the 200 (10/tier) | hit ≥70%, core 100%, P95 ≤20s | `suggest_condition` condition gate — **repointed off the 14** (monotone: LP/NM only); per-tier confusion matrix |
| `smoke:grading` | 10 `origin=grading` (leave-one-out) | hit ≥70%, P95 ≤25s | few-shot calibration effect; DMG remains weakest |
| `smoke:exemplars` (new, opt-in) | 150 tuning pool (leave-one-out) | hit ≥70%, P95 ≤25s | tuning signal (not a gate); per-tier confusion matrix |

**Repointing `smoke:m09` is a contract change.** Today `smoke:m09` runs against `condition-gold.json` (14 `origin=card-search`, LP/NM only). Moving it to the 50 held-out (tier-spanning) makes it a real condition test; `condition-gold.json` becomes a secondary LP/NM-only smoke or is deprecated for condition. Requires updating [`test-strategy.md`](../test-strategy.md) §7.6 and reviewing AGT-COND-001.

**Metrics to log:** per-tier hit rate, confusion matrix (predicted × expected), P50/P95 latency, images-per-call, approximate tokens-per-call. Run each smoke twice (baseline vs exemplars) and record the delta in [`knowledge/testing/`](../knowledge/testing/).

**Acceptance gate.** The `suggest_condition` generalization gate is the **50 held-out** (10/tier), measured every iteration; the 150 tuning pool leave-one-out is only a tuning signal, not a gate. Exemplars ship to default only if: `smoke:m08` (14) and `smoke:m09` (50 held-out) and `smoke:grading` (10) stay at or above their bars **and** show a measured improvement vs the no-exemplar baseline, with no regression in latency or error rate. Otherwise keep behind an env flag (default off).

---

## 5. Cost and latency budget

- Each exemplar is a 512px JPEG thumbnail (≈ a few KB, modest token cost). Cost scales linearly with images-per-call.
- Hard caps:
  - `image_search`: ≤ 4 images/call (3 exemplars + 1 user).
  - `suggest_condition`: ≤ 8 images/call (≤ 2/grade + 1 user; trim if exceeded).
- Cache exemplar data URLs in memory (already in `grading-exemplars.ts`; reuse the pattern).
- P95 budgets: `image_search` 20s, `suggest_condition` 20s, `smoke:grading`/`smoke:exemplars` 25–30s (exemplar calls are heavier; allow headroom for transient spikes).

---

## 6. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Domain gap (TCGrader clean photos vs user iPhone photos) | Don't over-claim; keep text rubric; measure delta before defaulting; keep N small |
| DMG front-photo limit (grade reflects whole card) | Exemplars do not fix DMG; keep the manifest evidence-boundary note; do not claim DMG is solved |
| Token/latency bloat | Hard caps on images-per-call; thumbnails; cache; env flag default-off until measured |
| Eval leakage | 14 `origin=card-search` held out as the `image_search` identity gate; 50 held-out (10/tier) as the `suggest_condition` gate, never exemplars; leave-one-out for `smoke:grading`/`smoke:exemplars`; disjoint exemplar vs eval sets |
| Licensing (TCGrader © photos) | Dev assets only, not shipped to production; production degrades to text rubric (ADR-019) |
| Over-fitting to TCGrader photo style | Stratify by era/rarity; cap exemplars; watch per-tier confusion for drift toward TCGrader-style answers |

---

## 7. Rollout (background job phases)

All phases run as the offline background job (§"Background training job"), not in the request path. Production stays on the baseline until a phase's gate is met and the job writes `selected-exemplars.json`.

| Phase | Background job work | Gate to write config |
| --- | --- | --- |
| 0 | Label `exemplars-clue-gold.json` for all 200 `origin=exemplars` samples (hand-verified TCGdex mapping) so all 200 have gold | Gold file reviewed |
| 0.5 | Stratified split of the 200 by tier → ~150 tuning pool + ~50 held-out (10/tier); write split to a versioned `exemplars-split.json` (held-out files never exemplars) | Split reviewed; held-out spans all 5 tiers |
| 1 | `image_search` few-shot: build loader, run `smoke:m08` A/B (baseline vs 3 exemplars from the 150); pick best fixed set | `smoke:m08` ≥ bar with measured Δ; write `selected-exemplars.json` image_search section |
| 2 | `suggest_condition` 2/grade from the 150 pool; run `smoke:m09` (50 held-out gate) + `smoke:grading` A/B; iterate the eval-improve loop (§"Eval-improve loop") | 50 held-out ≥ bar with measured Δ, stable across 2 runs; latency ≤ cap; write condition section |
| 3 (optional) | Retrieval-based selection if a fixed set plateaus; re-evaluate via smokes | Measured lift over fixed set; update config |
| 4 | `smoke:exemplars` leave-one-out on the 150 pool; publish per-tier confusion | Opt-in tuning signal; does not red PR |

Production flips to using `selected-exemplars.json` only after a phase passes its gate. Until then, loaders return empty (baseline). No UI flag.

---

## Eval-improve loop (the background job's tuning phase)

This operationalizes the three-step设想: index → batch-eval-and-improve → synthesize. It runs offline, never in the request path, never in the UI.

**Step 1 — Index.** Build `exemplars-clue-gold.json` for all 200 `origin=exemplars` samples: identity gold (`tcgdexCardId`, `name`, `localId`, `setHint`, `printLanguage`) + condition (from the manifest, with an `evidenceBoundary` flag since TCGrader grade ≠ front-photo grade). (Phase 0.)

**Step 2 — Batch eval and improve.** Split the 200 into the ~150 tuning pool and ~50 held-out (Phase 0.5). Each iteration:
1. Run the agent on the 150 tuning pool (leave-one-out) for both `image_search` and `suggest_condition`, in batches (a batch = N cards processed sequentially by the existing one-image-per-request API; batching is throughput only, not multi-image-per-call).
2. Compare each result against the index. Classify a mismatch as **true error** (wrong name/localId/candidate id, fabricated id, wrong condition tier outside the evidence boundary) vs **label noise** (condition within the known DMG/HP front-photo boundary). Only true errors are actionable.
3. Improve by one allowed action only: change the exemplar selection (which files, per-grade count) or the prompt/rubric text. **No model change, no code that bakes in a specific card, no per-card hard-coding.** Each change is reviewable and version-controlled.
4. Re-measure the **50 held-out** every iteration (the gate). Stop when: 50 held-out ≥ bar **and** stable across 2 consecutive runs. Do **not** chase 100% on the 150 — accept ≤5% known-boundary noise.

**Step 3 — Synthesize.** Write the final exemplar set + prompt/rubric changes to `selected-exemplars.json` and the prompt files; publish the per-tier delta vs baseline into [`knowledge/testing/`](../knowledge/testing/). Production loads only the result.

**Overfitting safeguards:**
- The 50 held-out (10/tier) is the **only generalization gate** for `suggest_condition`; the 150 leave-one-out is a tuning signal, not a gate.
- The 14 `origin=card-search` is the **only gate** for `image_search` identity (condition coverage irrelevant); it is **not** a condition gate (monotone).
- Allowed improvements are bounded (exemplar selection + prompt only); no per-card hard-coding.
- Stability criterion (≥ bar, 2 consecutive stable runs) replaces "repeat until all pass" — VL non-determinism makes 100% unreachable and chasing it overfits.
- Label noise is recorded, not chased.

---

## 8. File changes (proposed)

- `test-cards/exemplars/manifest.json` — already has `origin`; add an optional `clueGold` pointer per exemplar in Phase 0 (or keep a separate `exemplars-clue-gold.json` covering all 200 `origin=exemplars` samples).
- `test-cards/exemplars/selected-exemplars.json` — **new, written by the background job**, the versioned config production loads. Lists the chosen exemplar files per task (`image_search`, `suggest_condition`) with per-grade counts. Absent → baseline.
- `test-cards/exemplars/exemplars-split.json` — **new, written in Phase 0.5**: the stratified 150 tuning / 50 held-out split (held-out files listed; never exemplars).
- `apps/agent/src/image-search-exemplars.ts` — new, mirrors `grading-exemplars.ts`; reads `selected-exemplars.json` (image_search section), not the raw manifest.
- `apps/agent/src/grading-exemplars.ts` — read `selected-exemplars.json` (condition section) instead of hard-coded `origin=grading`; fall back to current behavior if config absent.
- `apps/agent/src/vision.ts` — `readCardFromImage` prepends exemplar turns when the loader returns non-empty.
- `scripts/train-exemplars.ts` — **new, the background job**: labels gold, splits 150/50, runs the eval-improve loop, picks the best fixed set, writes `selected-exemplars.json`, publishes the delta.
- `scripts/smoke-exemplars.ts` — new, leave-one-out on the 150 tuning pool (tuning signal used by the job).
- `scripts/smoke-m09.ts` — repoint at the 50 held-out (condition gate) instead of `condition-gold.json` (14, monotone). `condition-gold.json` becomes a secondary LP/NM-only smoke or is deprecated for condition.
- `package.json` — `train:exemplars` (run the background job), `smoke:exemplars` (tuning eval).
- Env: `IMAGE_SEARCH_EXEMPLARS` (default 3), `GRADING_EXEMPLARS_PER_GRADE` (exists). These are read by the **job** to bound candidate sets; production loaders read only `selected-exemplars.json`.
- Docs: this spec; ADR-019 update (point at the 200 pool + background job); new ADR for `image_search` exemplars once Phase 1 lands; [`test-strategy.md`](../test-strategy.md) §7.6 update for the repointed `smoke:m09`.

---

## 9. Open decisions

1. **`image_search` exemplar count** — 3 (default) vs 5. Trade-off: more exemplars = better calibration but higher latency/cost. The background job A/Bs both and writes the winner to `selected-exemplars.json`.
2. **Clue-gold labeling effort** — Phase 0 labels all 200 `origin=exemplars` samples (semi-automated, hand-verified). Larger one-time effort than a tiny subset, but it makes the 150 tuning pool selectable and the 50 held-out a real gate. Acceptable, or label a stratified ~60 that covers the hard-case axes first and expand later?
3. **Retrieval now or later** — defer to Phase 3 unless a fixed set clearly plateaus.
4. **Job cadence** — on-demand only, or also scheduled (e.g. nightly) / on manifest-prompt-model change in CI. Production is unaffected either way until the job writes a config.
5. **150/50 split ratio** — **decided: 方式1**, stratified 150 tune / 50 held-out (10/tier). Tunable later if the 50 held-out proves too small to detect overfit (e.g. raise to 60/140).

---

## Revision history

| Date | Note |
| --- | --- |
| 2026-08-10 | Initial: ICL-by-exemplars plan for M08 + M09, grounded in ADR-019 and the 200-card `test-cards/exemplars/` pool |
| 2026-08-10 | Revised: training is an offline background job (no UI); production loads the job's `selected-exemplars.json`; rollout phases are background-job gates |
| 2026-08-10 | Clarified: all 200 `origin=exemplars` files are samples — the full pool is eligible for selection; eval is leave-one-out across all 200; Phase 0 labels clue gold for all 200 |
| 2026-08-10 | Revised (方式1): stratified 150 tune / 50 held-out (10/tier) split for `suggest_condition`; 50 held-out is the only condition generalization gate, 150 leave-one-out is tuning signal; 14 `origin=card-search` is identity gate only (condition monotone); `smoke:m09` repointed off the 14; added eval-improve loop section |
| 2026-08-10 | Formalized as NFR story **AGT-QUAL-001**; status → Accepted; linked from `requirement.md` / `story-mapping.md` / `agent-ac.md` / `mvp-plan.md` **M09** |
| 2026-08-10 | Product confirmed **Done** (AGT-QUAL-001, M09); Phase 0–2 + first run artifacts shipped; Phase 3/4 optional |
| 2026-08-10 | Retrospective: ADR-025 (150/50 held-out gate); ops runbook `knowledge/ops/train-exemplars.md`; pack knowledge refreshed |
