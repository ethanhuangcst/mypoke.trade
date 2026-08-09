# APP-PRNT-003 — 官方卡片：英文源 + AI 翻译展示

**As a** 使用中文或日文界面的收藏者  
**I want to** 打开官方卡片时看到基于 TCGdex 英文的自动译文，并在失败时仍能读到英文原文  
**So that** 我能用母语理解图鉴内容且不被假「官方本地化」误导  

相关需求：[`requirement.md`](../requirement.md) 官方卡片 · 卡片内容加载与翻译  
依赖：AGT-TR-001 · APP-I18N-001  
原型：[`ui-mockup/05-print-detail.html`](../ui-mockup/05-print-detail.html)

---

## Acceptance criteria (Gherkin)

Feature: Official card content translation

  Background:
    Given a printable card exists in TCGdex under English as "base1-4"
    And the English name is "Charizard"
    And the English description is available from TCGdex

  Scenario: Chinese UI shows agent translation from English source
    Given the UI locale is "zh-CN"
    When the collector opens the official card for "base1-4"
    Then the system has loaded the card text from TCGdex English
    And the visible card name and description are in Simplified Chinese
    And the official card surface does not show an AI-translation badge
    And the official card surface does not offer a control to view English source text

  Scenario: Japanese UI shows agent translation from English source
    Given the UI locale is "ja"
    When the collector opens the official card for "base1-4"
    Then the visible card name and description are in Japanese

  Scenario: English UI shows English source without pretending to translate
    Given the UI locale is "en"
    When the collector opens the official card for "base1-4"
    Then the visible card name and description match the English source

  Scenario: Translation failure keeps English readable
    Given the UI locale is "zh-CN"
    And the translation service is unavailable
    When the collector opens the official card for "base1-4"
    Then the English source name and description remain visible
    And the message does not use the word "Timeout"

  Scenario: Changing UI locale refreshes card wording
    Given the official card is open with Chinese translated text
    When the collector switches the UI locale to "ja"
    Then the card name and description update to Japanese via translation

---

## Rules

- Always fetch encyclopedia text from TCGdex `en` first.
- Do not switch display copy to TCGdex `ja`/`zh` card pools for this story (ID / pool mismatch risk).
- Field "Language" on the card means print language (e.g. EN), not UI locale.
- Card art defaults to TCGdex English image URL.
