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
3. Call `finish_condition_suggestion`.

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
