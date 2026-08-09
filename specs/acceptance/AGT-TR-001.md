# AGT-TR-001 — 卡片相关内容互译（en / zh-CN / ja）

**As a** 系统  
**I want to** 将卡片相关文本（TCGdex 英文字段与 Poke-RAG 片段）在 `en` / `zh-CN` / `ja` 之间互译  
**So that** WebApp 能按 UI locale 展示图鉴与知识，且专有名词与数字不被误译  

相关需求：[`requirement.md`](../requirement.md) poketrade-agent · 卡片内容翻译  
协作：APP-PRNT-003 · AGT-RAG-001 · RAG-RET-001

---

## Acceptance criteria (Gherkin)

Feature: Card-related translation by poketrade-agent

  Scenario: Translate English card fields to Simplified Chinese
    Given an English card payload with name "Charizard" and a non-empty description
    When the agent translates the payload to "zh-CN"
    Then the result includes translated name and description in Simplified Chinese
    And numeric prices, set numbers, and stable codes remain unchanged
    And the result is marked as non-official translation metadata

  Scenario: Translate English card fields to Japanese
    Given an English card payload with name "Charizard"
    When the agent translates the payload to "ja"
    Then the result includes a Japanese name and description suitable for display

  Scenario: Translate RAG knowledge snippet to the active locale
    Given a Poke-RAG snippet written in English about Near Mint condition
    And the requested output locale is "zh-CN"
    When the agent translates the snippet for user-facing or agent context use
    Then the output is in Simplified Chinese
    And the source_id of the snippet is preserved

  Scenario: Round-trip between supported locales does not invent card facts
    Given an English description from TCGdex
    When the agent translates it to "ja" and then back to "en"
    Then the output does not introduce new attacks, HP, or set identities absent from the source
    And unresolved terms may keep an English gloss rather than hallucinating

  Scenario: Translation failure is explicit
    Given the upstream LLM is unavailable
    When the agent is asked to translate card text to "zh-CN"
    Then the agent returns a structured error
    And it does not return an empty success payload

---

## Rules

- Supported locales for this capability: `en`, `zh-CN`, `ja` only.
- Preserve: prices, card numbers, URLs, condition stable codes, IDs.
- Prompts live in versioned files (e.g. `translate-card.md`).
- Never claim Pokémon Company / marketplace official localization.
