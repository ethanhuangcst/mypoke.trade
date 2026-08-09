# Task: `image_search`

## Goal

From an uploaded card photo, extract **structured clues** (print-language original + translations into the UI locale) and a **list of TCGdex printing candidates**. The WebApp primary UX is an **AI recognize panel** plus **text search prefill**; candidates support ranking / Live smoke — the agent must **not** auto-select a single printing as the final answer.

---

## Orchestrator input

| Field | Required | Description |
| --- | --- | --- |
| `image_ref` | yes | Server-side reference to a resized card photo (path or data URL) |
| `locale` | no | UI locale (`zh-CN`, `ja`, `en`); drives **translated** clue fields — does **not** force TCGdex pool (pool follows print language on the card) |

---

## Recommended approach

1. Call `read_card_from_image` with `image_ref` (and UI locale) to extract searchable clues plus bilingual display fields.
2. Call `tcgdex_search_cards` using the strongest clues (name and/or localId) in the **card print language** pool.
3. Optionally call `tcgdex_get_card` on top candidates to enrich set name or image.
4. Call `finish_image_search` with candidates and clues.

You may skip or repeat steps based on tool results. If clues are weak, still finish honestly with an empty or short candidate list — **keep clues** so the UI can prefill text search.

---

## Finish tool: `finish_image_search`

### Success payload

```json
{
  "candidates": [
    {
      "id": "ja.SV4a-079",
      "name": "ネイティオ",
      "localId": "079",
      "set": "シャイニートレジャーex",
      "image": "https://...",
      "score": 0.92
    }
  ],
  "clues": {
    "name": "ネイティオ",
    "nameTranslated": "天然鸟",
    "localId": "079",
    "setHint": "SV4a",
    "rarityHint": null,
    "finishHint": null,
    "printLanguage": "ja",
    "ability": { "original": "アカシックセンス", "translated": "阿卡西感知" },
    "attack": {
      "original": "ちょうねんりき",
      "translated": "超念力",
      "damage": "80"
    },
    "rawText": ["ネイティオ", "079/190"],
    "confidence": 0.85
  }
}
```

| Field | Rules |
| --- | --- |
| `candidates` | Distinct TCGdex printing IDs; order by match confidence; no fabricated entries |
| `candidates[].id` | Stable refs (`en` bare; `zh-tw.*` / `ja.*` prefixed) |
| `clues` | Echo C1 output (may be partial); **include even when candidates empty** |
| `clues.name` / `nameTranslated` | Print-language name + UI-locale translation (`nameTranslated` optional when locale is `en` or same as print) |
| `clues.ability` / `attack` | Optional bilingual pairs for recognize panel; `null` or omitted when absent (e.g. Trainer cards with no attack) |
| `clues.printLanguage` | Print language as read from the card (`en` / `zh-tw` / `ja` / `fr` / `it` / `de` / `es` / `pt` / `ko`, etc.); the orchestrator maps unsupported pools to `all`/`en` |
| `clues.localId` | Prefer `041/063` when set total is visible (App uses denominator to correct M1S↔SV1S) |
| `clues.rarityHint` | Only from corner C/U/R → Common/Uncommon/Rare; else `null` (never invent Rare) |
| `clues.setHint` | Exact code; do not confuse `M1S` with `SV1S` |

### Empty / failure

- Unreadable image → `VISION_FAILED` or empty clues → `NO_MATCH`
- TCGdex search empty → `candidates: []`; do not invent IDs
- Do not claim official identification

---

## Task-specific rules

- Search the TCGdex pool matching **card print language**; if weak clues or empty results, broaden to `all`.
- Unknown HTTP routes must **not** use `message_key: error.invalid_request` (use `error.agent.unavailable`).
- Include `clues` even when `candidates` is empty — they drive the WebApp recognize panel and text-search prefill.
