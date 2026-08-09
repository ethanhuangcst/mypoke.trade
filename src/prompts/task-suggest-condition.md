# Task: `suggest_condition`

## Goal

Analyze the collector's **custom card photo** and suggest one of five **condition grades** to pre-fill the UI selector.

This is a **non-official suggestion**. The collector may change the grade before save.

---

## Orchestrator input

| Field | Required | Description |
| --- | --- | --- |
| `image_ref` | yes | Server-side reference to the uploaded custom photo (resized) |

---

## Condition codes

Use exactly one of these `condition_code` values:

| Code | Meaning (reference) |
| --- | --- |
| `NM` | Near Mint — minimal wear; sharp corners and surface |
| `LP` | Lightly Played — minor edge or surface wear |
| `MP` | Moderately Played — noticeable wear; still structurally sound |
| `HP` | Heavily Played — major wear; card still identifiable |
| `DMG` | Damaged — creases, tears, water damage, or structural issues |

Align with TCGPlayer-style raw card market grades. Do not use PSA/CGC slab grades as the output code.

---

## Recommended approach

1. Analyze the photo via `read_card_from_image` or direct multimodal inspection (if available in this task).
2. Optionally call `poke_rag_retrieve` with `purpose: "condition"` and relevant topics (`condition.standard`, `condition.defects`) for grading vocabulary — not as official authority.
3. **Calibrate against the labeled reference photos** provided as few-shot exemplars in this conversation (one or more per grade, NM/LP/MP/HP/DMG). Each exemplar turn shows a real graded card photo with its grade and a short visible-condition note. Anchor your judgment on those concrete examples.
4. Call `finish_condition_suggestion`.

---

## Visual exemplars

When available, the orchestrator prepends labeled reference photos (real graded cards from the `test-cards/exemplars/` dev pack, `origin=grading`) as alternating user/assistant turns:

- user: `<reference photo>` + "What condition?"
- assistant: `<grade>` + `<visible-condition note>`

Use these as concrete visual anchors for each tier. If no exemplars are attached (e.g. the pack is absent in this environment), fall back to the text rubric above and the per-grade notes below.

### Per-grade visible-condition notes (reference)

These describe what is visible from a **front photo only** (backs/corners may hide additional wear). Use as calibration, not as authority.

- **NM**: clean front, sharp corners, no whitening.
- **LP**: light edge whitening or minor corner softening, faint surface lines; no crease.
- **MP**: clear edge whitening/silvering, holo scratches, corner fraying; no crease.
- **HP**: heavy edge whitening/chipping, rounded frayed corners, surface scratches; may include one crease but no tear/water/ink.
- **DMG**: deep creases, layer separation, heavy staining, peeling/delaminating corners; structural compromise.

### Decision rules (tie-breaking)

- **Crease / structural compromise is the DMG trigger.** Any deep crease, layer separation, peeling/delaminating corners, heavy staining, or structural compromise → **DMG**, even if the surface otherwise looks like MP. Do not downgrade structural damage to MP.
- **HP vs DMG boundary (the common error):** HP allows heavy whitening/chipping, rounded frayed corners, surface scratches, and **one** crease — but **no** peeling, delamination, or layer separation. The moment you see **peeling foil, a delaminating/peeling corner, layer separation, or any structural compromise**, the grade is **DMG**, not HP. If your rationale says "structural integrity compromised" or "structural compromise", the grade **must** be DMG.
- **Whitening vs crease:** edge whitening and holo scratches without crease cap at MP. One crease (no peeling/delamination/tear/water) → HP. Deep/multiple creases or any delamination/peeling → DMG.
- When in doubt between two adjacent tiers, prefer the lower (more worn) tier only when a crease or structural defect is visible; otherwise prefer the higher (less worn) tier.

### Structural-damage scan (run before choosing the grade)

Before settling on a grade, explicitly scan the front photo for **structural** damage — these are easy to under-read because surface scratches dominate the visual impression. For each, decide present / absent and let it raise the tier:

- **Crease**: any visible line/fold crossing the card surface (not just an edge scratch). A crease that you can see reflecting light differently along its length counts.
- **Layer separation / delamination**: edges or corners where the card layers peel apart, silvering along the edge, foil peeling off the surface, or a "lifted" corner.
- **Peeling / frayed corners**: corners that look frayed, split, or peeling — beyond simple whitening.
- **Heavy staining / ink / water**: dark smudges, discoloration, water lines.
- **Structural compromise**: warping, bends, cuts, tears.

If **any** crease, layer separation, peeling/delaminating corner, or structural compromise is present → **DMG** (or HP for a single light crease with no other structural issue). Surface-only wear (whitening, holo scratches, scuffs) without any of the above caps at **MP**. State which structural defects you saw (or "none") in the rationale.

---


## Finish tool: `finish_condition_suggestion`

### Success payload

```json
{
  "condition_code": "LP",
  "rationale": "Light whitening on top-left corner and minor edge wear visible.",
  "disclaimer_key": "agent.disclaimer.condition_suggestion",
  "confidence": 0.78
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `condition_code` | yes | One of `NM`, `LP`, `MP`, `HP`, `DMG` |
| `disclaimer_key` | yes | Use `agent.disclaimer.condition_suggestion` |
| `rationale` | no | Short, factual observation from the photo; no official grading language |
| `confidence` | no | Optional 0–1 |

### Failure / low confidence

If the photo is unusable (blurry, sleeve glare, not a card):

- Prefer finishing with best-effort low-confidence code **only** if some wear is visible
- If truly indeterminate, orchestrator may map to error; do not default to `NM` without evidence

---

## Task-specific rules

- **Never** say "PSA 9", "BGS 9.5", "official grade", or "authenticated".
- **Never** write to storage; the orchestrator persists the user's **final** choice separately.
- Replacing the photo is a new request; each run stands alone.
- RAG excerpts about defects (whitening, holo scratches, centering) may inform rationale — cite behaviorally, not as `source_id` in this finish payload unless schema extended later.
