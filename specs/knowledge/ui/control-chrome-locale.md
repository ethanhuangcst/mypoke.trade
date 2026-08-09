---
title: 页头语言与控件描边实践笔记
type: design-direction
status: active
as_of: 2026-08-09
tags:
  - ui
  - i18n
  - mockup
related_spec: specs/ui-guideline.md
related:
  - adr/ADR-003-header-locale-and-control-chrome.md
  - knowledge/ui/collection-detail-mockups.md
---

# 页头语言与控件描边实践笔记

## Summary

原型阶段对语言切换与按钮阴影做过多轮修正。结论：语言三钮应**常显**；控件描边/圆角以语言开关为准；阴影用浅蓝短影。下列资产与踩坑供实现与后续 mock 复用。

## Evidence

- 纵向 dropdown：`top: calc(100% + 6px)` 空隙导致鼠标移向面板时失 hover，下方项无法点选。
- 头像「明」与语言「中」同色同形黄圆时，用户反馈视觉混淆。
- 搜索/按钮/卡瓦片曾用 `0 6–8px 0` 厚底块影，对比语言控件的短影显得脏、重。
- 「不再拥有的原因」区曾误用更重字重/视觉，与 `card-panel-facts` / `own-cond-row` 不一致。

## Lesson / guidance

1. **语言切换**：`.locale-switch` + 三个 `button[data-locale]`；演示脚本 `assets/locale-demo.js`；勿再引入 `.locale-trigger` / `.locale-menu-panel`。
2. **控件 token**（`mockup.css` `:root`）：`--control-border`、`--radius-control`、`--shadow-control`、`--shadow-sky`；按钮 `.btn*`、芯片 `.chip`、搜索框应对齐。
3. **阴影**：优先 `0 2px 0 … + 0 4–6px 12–18px` 浅蓝柔光；禁止为「卡通感」恢复大块硬底影。
4. **有过原因区**：字阶对齐品相行（`font-body` · ~0.73–0.76rem）；选中用 `--history` 左侧条，勿用 display 圆体加重。
5. 产品 AC 与命名以 `requirement.md` / `ui-guideline.md` 为准；本笔记不是代码真相。

## Links

- ADR：[`ADR-003-header-locale-and-control-chrome.md`](../../adr/ADR-003-header-locale-and-control-chrome.md)
- 原型：`specs/ui-mockup/01-catalog.html`、`assets/mockup.css`
- 验收：`specs/acceptance/APP-I18N-001.md`
