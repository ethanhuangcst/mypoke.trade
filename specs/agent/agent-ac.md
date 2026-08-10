# poketrade-agent — 验收标准（AC）

**格式：** Gherkin  
**设计：** [`agent-design.md`](./agent-design.md)  
**需求：** [`requirement.md`](../requirement.md)「poketrade-agent」  
**对照：** [`story-mapping.md`](../story-mapping.md) Agent 部分 · [`knowledge/agent/capabilities.md`](../knowledge/agent/capabilities.md)

Agent AC 验证 **独立 Agent 服务**（HTTP Task API + harness + 工具）的契约与边界；WebApp 展示见 [`app/app-ac.md`](../app/app-ac.md)。三服务边界见 [`ADR-006`](../adr/ADR-006-three-independent-services.md)。

---

## 索引

| ID | 能力 | Task / 工具 |
| --- | --- | --- |
| AGT-VISION-001 | C1 | `read_card_from_image` · `image_search` |
| AGT-MCP-001 | C2 | `tcgdex_search_cards`, `tcgdex_get_card` |
| AGT-RAG-001 | C3 | `poke_rag_retrieve` · 见 [`rag/rag-ac.md`](../rag/rag-ac.md) |
| AGT-COND-001 | C4 | `suggest_condition` · `finish_condition_suggestion` |
| AGT-COND-002 | C4 few-shot | `selected-exemplars.json` 生产加载 · `smoke:grading`（M11） |
| AGT-VAL-001 / 002 | C5 | `valuate` · `finish_valuation` |
| AGT-VAL-003 | 失败策略 | 全部 task |
| AGT-VAL-004 | 合规 | C5 |
| AGT-LIST-001 | C7 | `estimate_listing` · `finish_listing_estimate`（M11） |
| AGT-LIST-002 | 合规 | C7：AI 市价标记；有挂牌则拒绝覆盖 |
| AGT-TR-001 | C6 | `translate` · `finish_translation` |
| AGT-PRMPT-001 | 提示词 | Git `src/prompts/` · 加载 `src/agent/prompts.ts` |
| AGT-QUAL-001 | **非功能** · 样例离线训练 | `train:exemplars` · `selected-exemplars.json` · Live smokes |

---

## Harness 通用规则

```gherkin
Background:
  Given poketrade-agent runs as an independent service process separate from WebApp and poke-rag
  And it runs each task in a request scope without direct App database write tools
  And the model must finish with a schema-validated structured payload or structured error
  And tool rounds are capped per agent-design limits
  And browser clients never call the Agent port or receive LLM or MCP secrets
```

- 禁止：官方鉴定/官方估值/官方译文表述；覆盖用户最终 `condition_code`；静默成功。
- 错误：`error_code`, `retryable`, `message_key`（i18n）；禁止用户可见 `"Timeout"` 字面。
- 估价 `sources` 须区分 **mcp / rag / llm**。

---

## AGT-VISION-001 — 从照片读取卡片信息（C1）

**Task：** `image_search`（第一步）

```gherkin
Scenario: Extract searchable clues from card photo
  Given a legible photo of a Pokémon TCG card
  When the agent runs read_card_from_image on a resized server-side image reference
  Then the result includes structured clues such as name and/or collector number and/or set hint
  And a confidence or rawText field is present for downstream search
  And when UI locale is zh-CN or ja, translated display fields are included for the recognize panel
    (e.g. nameTranslated and optional ability/attack bilingual pairs — original print language + UI locale)

Scenario: Unreadable photo returns vision failure
  Given a blank or non-card image
  When read_card_from_image runs
  Then the agent returns VISION_FAILED or an empty clue set mapped to NO_MATCH
  And no fabricated card identity is returned
```

**HTTP 错误约定（2026-08-09）：** 未知路由 / 404 使用 `error_code: LLM_FAILED`（或非 `NO_MATCH`）与 `message_key: error.agent.unavailable`，**禁止**再用 `error.invalid_request`（避免 WebApp 显示「请求无效」误导为客户端坏请求）。  
**补充（2026-08-10）：** 请求体 Zod 失败 → `error.invalid_request`；`finish_*` 输出 Zod 失败 → `error.agent.*_failed`（估价用 `error.agent.valuate_failed`），不得冒充客户端坏请求。

---

## AGT-MCP-001 — TCGdex 目录与市价（C2）

```gherkin
Scenario: Search returns candidate printings
  Given TCGdex contains printings matching name "Charizard"
  When tcgdex_search_cards is invoked with that name
  Then a list of CardBrief entries with tcgdx ids is returned
  And results are truncated to the configured candidate limit

Scenario: Get card returns USD anchor and encyclopedia fields
  Given printing id "base1-4" exists in TCGdex English
  When tcgdex_get_card is invoked for "base1-4"
  Then name, set, localId, image, and USD market fields with updated_at are returned

Scenario: MCP failure surfaces structured error
  Given TCGdex is unavailable
  When tcgdex_get_card is invoked
  Then the agent maps the failure to MCP_FAILED with retryable per policy
```

---

## AGT-RAG-001 — 知识检索（C3）

与 Poke-RAG 检索 AC 见 [`rag/rag-ac.md`](../rag/rag-ac.md) § AGT-RAG-001。

```gherkin
Scenario: Valuation task retrieves knowledge snippets
  Given indexed corpus contains condition and pricing semantics for English printings
  When the valuate task calls poke_rag_retrieve for a known tcgdex_card_id
  Then top-k chunks with source_id are returned or cacheHit is true
  And excerpts are truncated for context limits

Scenario: RAG unavailable degrades valuation
  Given poke_rag_retrieve times out or index is down
  When the valuate task runs
  Then finish_valuation may still succeed with sources.rag.unavailable true
  And the agent does not invent knowledge base citations
```

---

## AGT-COND-001 — 建议品相（C4）

**Task：** `suggest_condition`

```gherkin
Scenario: Suggest one of five stable condition codes
  Given a custom card photo was uploaded for an owned copy flow
  When suggest_condition completes successfully
  Then finish_condition_suggestion returns condition_code in NM|LP|MP|HP|DMG
  And a disclaimer_key is present
  And rationale is optional text

Scenario: Suggestion does not overwrite user-final grade in storage
  Given the user already manually selected condition "LP"
  When suggest_condition returns "NM"
  Then orchestrator storage keeps "LP" as user-final until the user saves a change
```

---

## AGT-COND-002 — 品相 few-shot 生产加载（M11）

**Task：** `suggest_condition`（运行时注入；不新增 task 名）

```gherkin
Scenario: Production loader prefers selected-exemplars.json
  Given AGT-QUAL-001 wrote test-cards/exemplars/selected-exemplars.json
  When suggest_condition builds the VL prompt
  Then grading-exemplars loads the condition section from that file
  And held-out gate photos are never injected as exemplars

Scenario: Missing config falls back to origin=grading
  Given selected-exemplars.json is absent
  When suggest_condition builds the VL prompt
  Then the loader uses origin=grading photos (one per grade by default)
  And the task still completes or fails honestly without crashing

Scenario: Calibration gate remains green
  Given the production loader path above
  When smoke:grading runs (leave-one-out on origin=grading)
  Then hit rate and P95 meet test-strategy thresholds
```

---

## AGT-VAL-001 — 无图估值（C5）

**Task：** `valuate`

```gherkin
Scenario: Structured USD valuation from condition and MCP anchor
  Given tcgdex_card_id "base1-4" and user-final condition_code "NM"
  And tcgdex_get_card returns a USD market anchor
  When valuate completes without custom image
  Then finish_valuation returns value_usd and currency "USD"
  And sources.mcp includes card_id and price metadata
  And sources.rag lists source_ids or marks unavailable
  And disclaimer_key is present

Scenario: Agent does not change user condition in output
  Given user-final condition_code "MP"
  When valuate completes
  Then the result does not instruct the UI to change condition to another grade

Scenario: Valuation summary matches UI locale
  Given locale "zh-CN" (or "ja") on the valuate request
  When finish_valuation succeeds
  Then summary is written in that UI locale (Simplified Chinese / Japanese)
  And condition codes (NM|LP|MP|HP|DMG) and USD amounts remain untranslated tokens
  And locale "en" keeps an English summary

Scenario: Missing TCGdex listing uses AI printing estimate as anchor
  Given tcgdex_get_card returns no usable USD listing
  And estimate_listing can produce an AI printing reference (price_source ai)
  When valuate runs for a user-final condition_code
  Then finish_valuation value_usd is derived from that AI printing reference adjusted for condition
  And the result is not forced to 0 solely because MCP listing was empty
```

---

## AGT-VAL-002 — 有图估值（C5）

```gherkin
Scenario: Valuation may use custom photo with user-final condition
  Given a custom image reference and user-final condition_code "LP"
  When valuate completes
  Then finish_valuation returns USD value and summary
  And user-final condition remains "LP" in orchestrator input regardless of image analysis hints
```

---

## AGT-VAL-003 — 失败与超时策略

```gherkin
Scenario: Structured error on LLM failure
  Given the upstream LLM is unavailable
  When any agent task runs
  Then the response is ok false with error_code LLM_FAILED or DEADLINE
  And retryable is set consistently
  And message_key is suitable for i18n without the word "Timeout"

Scenario: Finish payload schema failure is not an invalid client request
  Given valuate request body passed orchestrator Zod
  When finish_valuation parsing fails (model output schema invalid)
  Then the response uses error_code SCHEMA_INVALID or LLM_FAILED
  And message_key is error.agent.valuate_failed (not error.invalid_request)

Scenario: Max tool rounds exceeded
  Given the model keeps calling tools without finish
  When max_tool_rounds is reached
  Then the agent returns DEADLINE or equivalent structured error
  And does not return partial success as final
```

---

## AGT-VAL-004 — 非官方表述约束

```gherkin
Scenario: Valuation output excludes official claims
  Given a successful finish_valuation payload
  Then summary and structured fields do not claim Pokémon Company, TCGplayer, PSA, or shop official appraisal
  And disclaimer_key references non-official valuation copy
```

---

## AGT-LIST-001 — 缺挂牌市价估算（C7，M11）

**Task：** `estimate_listing`  
**排期：** [`mvp-plan.md`](../mvp-plan.md) **M11**

```gherkin
Scenario: Estimate listing when TCGdex has no USD market price
  Given tcgdex_get_card returns no usable TCGPlayer USD listing for the card
  When estimate_listing completes with real poke_rag_retrieve
  Then finish_listing_estimate includes value_usd in USD
  And price_source is "ai"
  And sources include rag and llm contributions (or rag marked unavailable)
  And condition_code is not required or used

Scenario: Uses RAG context for comparable market knowledge
  Given estimate_listing runs for a known tcgdex_card_id
  When poke_rag_retrieve returns snippets
  Then the finish payload may cite those source_ids in summary or sources
  And the agent does not invent TCGplayer product IDs as proof of a listing
```

---

## AGT-LIST-002 — AI 市价合规与挂牌优先（C7，M11）

```gherkin
Scenario: Refuse to override an existing marketplace listing
  Given tcgdex_get_card returns a non-null TCGPlayer USD market price
  When estimate_listing is invoked
  Then the agent returns a structured error such as LISTING_EXISTS
  And does not return finish_listing_estimate with an AI price

Scenario: AI listing estimate is labeled non-marketplace
  Given a successful finish_listing_estimate payload
  Then price_source is "ai"
  And disclaimer_key references AI reference market price copy
  And summary does not claim TCGplayer, Cardmarket, or Pokémon Company official listing
```

---

## AGT-TR-001 — 卡片内容互译（C6）

**Task：** `translate`

```gherkin
Scenario: Translate English card fields to Simplified Chinese
  Given an English card payload with name "Charizard" and a non-empty description
  When the agent translates the payload to "zh-CN"
  Then the result includes translated name and description in Simplified Chinese
  And numeric prices, set numbers, and stable codes remain unchanged
  And the result is marked as non-official translation metadata

Scenario: Species name must not be replaced with a different Pokémon
  Given an English card payload with name "Surskit"
  When the agent translates the payload to "zh-CN"
  Then the translated name refers to Surskit (溜溜糖球), not another species
  And the Web BFF may further ground `fields.name` via PokeAPI species tables
  And `fields.name` remains the pure translation (e.g. "溜溜糖球"), not a slash-composed "Surskit/溜溜糖球"

Scenario: Translate English card fields to Japanese
  Given an English card payload with name "Charizard"
  When the agent translates the payload to "ja"
  Then the result includes Japanese name and description suitable for display
  And `fields.name` remains the pure Japanese translation (Web UI may compose "Charizard/…" for display)

# Display composition (WebApp APP-PRNT-003; not Agent payload):
# UI locale zh-CN/ja + English print → title "{printName}/{translatedName}"

Scenario: Translate RAG knowledge snippet to the active locale
  Given a Poke-RAG snippet in English about Near Mint condition
  And the requested output locale is "zh-CN"
  When the agent translates the snippet
  Then the output is in Simplified Chinese
  And source_id of the snippet is preserved

Scenario: Round-trip does not invent card facts
  Given an English description from TCGdex
  When the agent translates to "ja" and back to "en"
  Then the output does not introduce new attacks, HP, or set identities absent from the source

Scenario: Translation failure is explicit
  Given the upstream LLM is unavailable
  When the agent is asked to translate card text to "zh-CN"
  Then the agent returns a structured error
  And it does not return an empty success payload
```

**Rules：** 支持 `en` / `zh-CN` / `ja`；保留价格、卡号、URL、品相码、ID；prompt 版本化；不用 TCGdex `{lang}` 卡池替代翻译。

**WebApp：** APP-PRNT-003 · [`app/app-ac.md`](../app/app-ac.md)

---

## AGT-PRMPT-001 — 版本化提示词

```gherkin
Scenario: Task prompts live in version control
  Given the repository contains src/prompts/agent-system.md and task-specific prompt files
  When a maintainer changes valuation or translation behavior
  Then changes occur in those prompt files under Git review
  And runtime loads prompts via src/agent/prompts.ts by task name image_search|suggest_condition|valuate|estimate_listing|translate

Scenario: System prompt enforces finish tools and source separation
  Given any agent task runs
  Then the system prompt instructs use of finish_* tools for structured delivery
  And instructs distinguishing MCP, RAG, and LLM inference in outputs
```

---

## AGT-QUAL-001 — 以图样例离线训练与质量闸门（非功能）

**类型：** 非功能需求（质量 / 运维）  
**计划：** [`train-by-exemplars.md`](./train-by-exemplars.md)  
**决策：** [ADR-019](../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md) · [ADR-023](../adr/ADR-023-few-shot-visual-exemplars-image-search.md) · [ADR-025](../adr/ADR-025-stratified-held-out-condition-gate.md)  
**排期：** [`mvp-plan.md`](../mvp-plan.md) **M09**  
**Runbook：** [`knowledge/ops/train-exemplars.md`](../knowledge/ops/train-exemplars.md)

```gherkin
Scenario: Training is offline and never user-triggered
  Given a collector uploads a card photo for image_search or suggest_condition
  When the Agent request completes
  Then no training job runs in the request path
  And no training UI or toggle is exposed
  And the Agent does not write model weights or per-request exemplar search results

Scenario: Background job writes a versioned exemplar config
  Given test-cards/exemplars has origin=exemplars photos and a stratified exemplars-split.json
  And exemplars-clue-gold.json covers the image_search clue gold for that pool
  When a maintainer runs npm run train:exemplars with live VL credentials
  Then the job evaluates candidate exemplar sets against the identity gate (14 origin=card-search) and the condition gate (50 held-out, 10 per tier)
  And it writes test-cards/exemplars/selected-exemplars.json with image_search.files and suggest_condition.perGrade
  And it publishes a measurable delta vs the no-exemplar baseline under specs/knowledge/testing/

Scenario: Production loaders inject only the selected fixed set
  Given selected-exemplars.json lists files for image_search and/or suggest_condition
  When runImageSearch or runSuggestCondition runs
  Then grading-exemplars.ts and image-search-exemplars.ts load only those files (respecting exclude_exemplar_file for leave-one-out)
  And if the config is absent or a section is empty the handler degrades to the text rubric / single-image baseline without throwing

Scenario: Gates stay honest (no eval leakage)
  Given the 50 held-out files from exemplars-split.json
  When smoke:m09 runs as the suggest_condition generalization gate
  Then those held-out files are never used as few-shot exemplars
  And smoke:m08 uses the 14 origin=card-search cards as the image_search identity gate only
  And smoke:exemplars leave-one-out on the 150 tuning pool is a tuning signal and not the ship gate

Scenario: Ship bar for default exemplar injection
  Given a candidate selected-exemplars.json from train:exemplars
  When Live smokes smoke:m08 and smoke:m09 are measured
  Then each gate hit rate is at least 70 percent (neighbor tolerance allowed for condition)
  And P95 stays within the agreed budget for that smoke
  And the job only promotes a set that beats the no-exemplar baseline with a measured lift
  And if the bar is not met the config notes keep the set behind env flag or empty sections (baseline)
```

**Scripts：** `npm run label:clue-gold` · `split:exemplars` · `train:exemplars` · `smoke:m08` · `smoke:m09` · `smoke:exemplars` · `smoke:grading`  
**测试策略：** [`test-strategy.md`](../test-strategy.md) §7.6

---

## Task: image_search（端到端）

```gherkin
Scenario: Photo to candidates and bilingual clues
  Given a photo of a readable Pokémon TCG card
  When orchestrator runs task image_search
  Then candidates may include tcgdex ids with names and images (for smoke / ranking)
  And clues from C1 include print-language originals plus UI-locale translations for the WebApp recognize panel
  And the agent does not auto-select a single printing as the final user choice

Scenario: No match after search
  Given read_card_from_image returns weak clues
  And tcgdex_search_cards returns empty
  Then the agent returns NO_MATCH or empty candidates with retryable false
  And clues are still returned when available so the UI can prefill text search
```

**WebApp：** APP-SRCH-002（主路径：识别条 + 回填文字搜；见原型 `18`）

---

## Task: suggest_condition（端到端）

**WebApp：** APP-OWN-004

---

## Task: valuate（端到端）

**WebApp：** APP-OWN-003 · APP-VAL-001

---

## Task: translate（端到端）

**WebApp：** APP-PRNT-003

---

## 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-10 | **AGT-QUAL-001 Done**：train-by-exemplars 产品确认完工 |
| 2026-08-10 | 新增 **AGT-QUAL-001**（非功能）：train-by-exemplars 离线作业、`selected-exemplars.json`、诚实闸门与 ship bar |
| 2026-08-09 | AGT-TR-001：明确 `fields.name` 为纯译文；`印刷原名/译文` 复合展示属 WebApp APP-PRNT-003 |
| 2026-08-09 | 初版：对齐 agent-design；整合原 AGT-TR-001 acceptance |
