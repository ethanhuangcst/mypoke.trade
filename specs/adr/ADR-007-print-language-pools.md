# ADR-007: 印刷语言卡池（en / zh-tw / ja）与 UI locale 分离

## Status

Accepted

## Context

默认 UI locale 为 `zh-CN`，收藏者会用中文名搜索。TCGdex 的 `{lang}` 路径同时影响「文案语言」与「市场印刷卡池」，且 **`en` / `zh-tw` / `ja` 的卡片 ID 常不对齐**。若把 UI 语言切换成「换 TCGdex lang」，会弄混界面本地化与印刷市场，并导致详情 404。

备选方案包括：仅英文池 + 物种别名；用 `/zh-cn`；或按 UI locale 自动切卡池。

## Decision

1. **UI locale**（`zh-CN` / `ja` / `en`）只驱动产品 i18n（及后续英文印刷的 Agent `translate`），**不**切换 TCGdex 卡池。
2. **印刷语言筛选** `printLang` 显式选择市场卡池：`en`（默认）· `zh-tw` · `ja` · `all`（三池合并检索/列表）。
3. **不做** `/zh-cn` 产品卡池（覆盖薄、ID 不对齐）。
4. 非英文印刷使用稳定引用：`zh-tw.{id}` · `ja.{id}`；英文保持裸 TCGdex id。详情请求 `/{lang}/cards/{id}`。
5. 跨语物种名搜索经本地别名表（PokeAPI 衍生）在各池间映射。

## Rationale

- 繁中/日语是真实市场印刷，需可筛选，不能藏进 UI locale。
- 别名使「皮卡丘」在英文池仍可用；繁中/日语池则直查印刷原文名。
- 稳定前缀避免跨池 ID 碰撞与错误卡池详情。

## Consequences

- 筛选芯片与 API 必须支持四档 `printLang`；`all` 的分页为合并近似，后续可再优化。
- 副本绑定与后续收藏需能保存印刷池引用（非仅裸 id）。
- 英文印刷的 UI 翻译仍走 M05 Agent；繁中/日语印刷以池内原文为真相。

## Date

2026-08-09

## Links

- [`knowledge/ui/print-language-pools.md`](../knowledge/ui/print-language-pools.md)
- [`knowledge/tcgdex-i18n-probe.md`](../knowledge/tcgdex-i18n-probe.md)
- [`mvp-plan.md`](../mvp-plan.md) M01
