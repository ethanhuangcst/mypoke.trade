# Task: `image_search`

## Goal

From an uploaded card photo, produce a **list of TCGdex printing candidates** so the collector can pick the correct version in the UI.

You **must not** auto-select a single printing as the final answer.

---

## Orchestrator input

| Field | Required | Description |
| --- | --- | --- |
| `image_ref` | yes | Server-side reference to a resized card photo |
| `locale` | no | UI locale (`zh-CN`, `ja`, `en`); does not change TCGdex pool (English) |

---

## Recommended approach

1. Call `read_card_from_image` with `image_ref` to extract searchable clues (name, collector number, set hint, finish hint, raw text).
2. Call `tcgdex_search_cards` using the strongest clues (name and/or localId).
3. Optionally call `tcgdex_get_card` on top candidates to enrich set name or image for disambiguation.
4. Call `finish_image_search` with candidates and clues.

You may skip or repeat steps based on tool results. If clues are weak, still finish honestly with an empty or short candidate list.

---

## Finish tool: `finish_image_search`

### Success payload

```json
{
  "candidates": [
    {
      "id": "base1-4",
      "name": "Charizard",
      "localId": "4",
      "set": "Base Set",
      "image": "https://...",
      "score": 0.92
    }
  ],
  "clues": {
    "name": "Charizard",
    "localId": "4",
    "setHint": "Base",
    "rarityHint": null,
    "finishHint": "holo",
    "rawText": ["Charizard", "4/102"],
    "confidence": 0.85
  }
}
```

| Field | Rules |
| --- | --- |
| `candidates` | Array of distinct TCGdex printing IDs; order by match confidence; omit fabricated entries |
| `candidates[].id` | Must come from `tcgdex_search_cards` or `tcgdex_get_card` |
| `candidates[].score` | Optional 0–1 relative match score |
| `clues` | Echo structured output from `read_card_from_image` (may be partial) |

### Empty / failure

- Unreadable image or non-card photo → `candidates: []`, low or zero `confidence`, orchestrator maps to `VISION_FAILED` or `NO_MATCH`
- TCGdex search returns nothing → `candidates: []`; do not invent IDs
- Do not claim official identification

---

## Task-specific rules

- Search the **English** TCGdex catalog unless tool API specifies otherwise.
- Return enough candidates for UI disambiguation (same name, different sets), but respect tool truncation limits.
- Include `clues` even when `candidates` is empty — they help debugging and empty-state UX.
