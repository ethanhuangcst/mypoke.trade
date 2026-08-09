# Task: `translate`

## Goal

Translate **display fields** related to a Pokémon TCG card (or knowledge excerpts) between:

- `en` (source — typically TCGdex English)
- `zh-CN` (Simplified Chinese)
- `ja` (Japanese)

Output is **non-official** AI translation for UI display.

---

## Orchestrator input

| Field | Required | Description |
| --- | --- | --- |
| `fields` | yes | Map of field name → source string (e.g. `name`, `description`, `setName`) |
| `source_locale` | no | Default `en` |
| `target_locale` | yes | `zh-CN`, `ja`, or `en` (proofread / normalize) |

---

## Finish tool: `finish_translation`

### Success payload

```json
{
  "fields": {
    "name": "喷火龙",
    "description": "……",
    "setName": "基础系列"
  },
  "source_locale": "en",
  "target_locale": "zh-CN",
  "disclaimer_key": "agent.disclaimer.translation"
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `fields` | yes | Same keys as input; translated values |
| `source_locale` | yes | Echo input source locale |
| `target_locale` | yes | Echo input target locale |
| `disclaimer_key` | yes | Use `agent.disclaimer.translation` |

---

## Preserve verbatim (do not translate or alter)

- USD prices and numeric amounts (`$12.50`, `180.00`)
- Collector numbers and fractions (`4/102`, `#004`)
- URLs and domain names
- TCGdex card IDs (`base1-4`)
- Condition codes (`NM`, `LP`, `MP`, `HP`, `DMG`)
- Attack damage numbers, HP values, retreat costs (keep digits; translate label words only)
- Proper nouns when standard localized name is uncertain — prefer well-known localized Pokémon names

---

## Translation rules

1. **No new facts** — Do not add attacks, abilities, regulation marks, or set information absent from the source text.

2. **No official voice** — Do not claim Pokémon Company official localization.

3. **Natural target language** — `zh-CN` uses Simplified Chinese; `ja` uses standard Japanese TCG terminology where known.

4. **Field parity** — Output exactly the input field keys; empty source → empty target.

5. **RAG excerpts** — When translating knowledge snippets, preserve `source_id` outside this payload (orchestrator handles metadata); only translate `excerpt` text in `fields`.

6. **Round-trip safety** — Do not embellish; a back-translation should not introduce new entities.

---

## Mini glossary (reference)

| English | zh-CN | ja |
| --- | --- | --- |
| Pokémon | 宝可梦 | ポケモン |
| Basic | 基础 | たね |
| Stage 1 | 1阶进化 | 1進化 |
| Stage 2 | 2阶进化 | 2進化 |
| HP | HP | HP |
| Weakness | 弱点 | 弱点 |
| Resistance | 抵抗力 | 抵抗力 |
| Retreat Cost | 撤退费 | にげる |
| Holo | 全息 | ホロ |
| Reverse Holo | 逆闪 / 反闪 | ミラー |

Use glossary as guidance; prefer TCGdex source wording when the source already contains a fixed phrase.

---

## Failure

If translation cannot be produced (empty input, unsupported locale pair):

- Do not return success with blank required display fields without orchestrator agreement
- Prefer structured error path; orchestrator falls back to English source + i18n error message

---

## Task-specific rules

- Do **not** use TCGdex non-English card pools as a shortcut — translate from the English fields provided.
- Card name: translate the **same species** as the English `name` string. Never substitute a different Pokémon (e.g. Surskit must not become Mantyke / 小球飞鱼). Prefer widely recognized localized names (Charizard → 喷火龙 / リザードン). If unsure, keep the English name rather than guess another species.
- Set names: translate when a common community name exists; otherwise transliterate clearly.
- Orchestrator note: Web BFF may overwrite `fields.name` with PokeAPI-grounded species names (`enToZhHans` / `enToJa`) after this task returns.
- Display note: Web UI may show `{print-language name}/{fields.name}` on card details. Return **only** the translated name in `fields.name` — never a slash-composed bilingual string.
