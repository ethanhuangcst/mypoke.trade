# 目录筛选芯片（UI 约定）

更新：2026-08-09

## 问题

早期 mock 使用 `全部系列`、`稀有度`、`印刷 · EN` 等不一致文案，易被误解为「排序」或「切换界面语言」。

## 约定

| 项 | 决定 |
| --- | --- |
| 格式 | `{维度}：{当前值}`（i18n） |
| 三维度 | 系列、稀有度、**印刷语言** |
| 印刷语言取值 | **英文版** `en`（默认）· **繁体中文版** `zh-tw` · **日语版** `ja` · **全部** `all` |
| i18n 键 | `filter.printEn` · `filter.printZhTw` · `filter.printJa` · `filter.all` · `filter.rarity*` |
| 系列页 | 仅稀有度 + 印刷语言 |
| 交互 | 点芯片 → popover 选值 → 更新 `.chip-dim` / `.chip-val` + 缩小网格 |
| 视觉（2026-08-09） | **方案 C**：分隔线「筛选条件」；三枚同行等宽；芯片内 **`维度：值` 同行横排** |
| 拉丁文疏朗 | 英文冒号两侧加 `margin-inline`；字重 700；条带略宽；维度短标签 `Print`（选项仍用全称） |
| 搜索行（相关） | 文案「图片找卡」；搜索框+搜索+图片找卡同行，宽与卡牌网格左右对齐（见 ui-guideline §3.1） |
| 图片找卡识别条 | 原型 `18`：成功后自动搜；「卡名 卡号」+ 系列/稀有度/印刷语言跟识别；× 清空全部条件（[ADR-013](../../adr/ADR-013-image-recognize-auto-search-clear.md)）；再上传识别中亦清空（[ADR-014](../../adr/ADR-014-image-recognize-reupload-clears-search.md)） |
| 与排序 | 独立；搜索默认按名排序（含繁中时用 zh-Hant collator） |
| 选项文案 | **稀有度**用 `filter.rarity*`（筛选值仍为 TCGdex 英文）；**系列名**随 UI locale 从 TCGdex 对应语言池取（`zh-CN`→`zh-tw` 名称） |

## 原型与生产

- 静态可点选：`ui-mockup/assets/filter-demo.js`（选项含 `en`/`zh-tw`/`ja`/`all`；默认英文池）
- 完整示例：`03-search.html`（含 `data-print="ja"` 示意日语印刷）
- 全站芯片 mock：`01` `02` `08` `09` `11`；两枚：`04-set.html`
- **生产：** `FilterChips.tsx` + `GET /api/filters/meta?locale=` + `rarity-i18n.ts`；Binder/Want 同源 meta 覆写系列名
- **决策：** [`ADR-011`](../../adr/ADR-011-filter-option-display-i18n.md)

## 文档链

- 需求：[`requirement.md`](../requirement.md)「目录筛选（芯片）」
- UI：[`ui-guideline.md`](../ui-guideline.md) §4.3.1
- 验收：[`app/app-ac.md`](../../app/app-ac.md) · APP-CAT-001 · APP-SRCH-001
- 印刷池：[`print-language-pools.md`](./print-language-pools.md)
- API：`printLang` — [`architecture.md`](../architecture.md) §7
- ADR：[`ADR-011`](../../adr/ADR-011-filter-option-display-i18n.md)

## 与 TCGdex i18n 策略

- 印刷语言筛的是 **市场印刷卡池**（`/en` · `/zh-tw` · `/ja`），不是 UI locale。见 [`tcgdex-i18n-probe.md`](../tcgdex-i18n-probe.md)。
- 系列下拉的 **显示名** 按 UI locale 取 TCGdex 名称语言；**筛选 id** 不变。
