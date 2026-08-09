---
title: 收藏详情 Mock 资产地图
type: design-direction
status: active
as_of: 2026-08-09
tags:
  - ui-mockup
  - collection
related_spec: specs/ui-guideline.md
related:
  - adr/ADR-001-card-detail-surfaces.md
  - adr/ADR-002-previously-owned-copy-model.md
  - adr/ADR-004-want-success-feedback.md
  - adr/ADR-005-owned-success-return-detail.md
  - knowledge/ui/control-chrome-locale.md
---

# 收藏详情 Mock 资产地图

## Summary

静态原型 `specs/ui-mockup/` 中，卡片详情与成功反馈按**三套表面 + 三种成功流**组织。屏幕为独立 HTML（无左侧原型导航、无顶部状态条）；变体用 query（`?mode=create` / `?flow=previous|want`）。实现或改文档时优先对照本表，避免重新引入已否决的列表内按钮或 05 布局承载有过编辑。

## 屏幕与故事映射

| 文件 | 表面 | 布局 | 关键故事 |
| --- | --- | --- | --- |
| `05-print-detail.html` | 官方卡片 | `card-panel` | APP-PRNT-001/002 |
| `06-own-condition.html` | 加入已有 · 品相编辑 | `card-panel--edit` | APP-OWN-001/004 |
| `10-copy-detail.html` | 我的卡片（已有） | `card-panel--edit` | APP-BIND-002 |
| `16-previous-detail.html` | 有过的卡片 / 加入有过 | `card-panel--edit` + 原因行 | APP-PREV-001/004 |
| `09-binder-previous.html` | 有过的卡 Tab 列表 | `card-grid`（同 08） | APP-PREV-002 |
| `07-success.html` | 烟花成功 | overlay | APP-OWN-001 / APP-PREV-001 / APP-WANT-001 |

## CSS / JS 依赖

| 资产 | 用于 |
| --- | --- |
| `card-panel.css` | 05 官方卡片；16/06/10 共用基础 |
| `own-edit.css` + `own-edit.js` | 06 / 10 品相区、照片上传 |
| `previous-detail.css` + `previous-edit.js` | 16：`.reason-row` 内芯片 + 始终可见的说明输入（非 other 禁用） |
| `screens.js` | 07 烟花；`?flow=previous|want` 切换成功文案与 CTA |

## 成功流变体（07）

| `flow` | 标题 | 主 CTA | 次 CTA | 卡片样式 |
| --- | --- | --- | --- | --- |
| （默认）已有 | 已加入我的卡册！ | 返回卡片详情（`return`） | 去看看卡册 → 08 | 黄边 |
| `previous` | 已加入「有过的卡」 | 返回卡片详情（`return`） | 去看看有过的卡 → 09 | `success-msg--history` 紫边 |
| `want` | 已加入「想要的卡」 | 返回卡片详情（`return`） | 查看想要的卡 → 11 | `success-msg--wish` 粉边 |

入口：`06` 保存 → `07-success.html?return=05-print-detail.html`；`05` 点「想要」→ `07-success.html?flow=want&return=…`。

成功弹层共用结构：标题 + 一句说明 + 左主右次（`btn-primary` / `btn-secondary`）。**三流主 CTA 均为「返回卡片详情」**。状态色仅体现在卡片描边（黄 / 紫 / 粉）。「还有一张」已删除（ADR-005）。

## 16 三入口

| 来源 | URL | 底栏 |
| --- | --- | --- |
| 05 · 有过 | `16?mode=create` | 取消 · 保存到有过的卡 |
| 10 · 不再拥有 | `16?mode=create` | 同上 |
| 09 · 点卡片 | `16` | 重新拥有 · 再次想要 · 移除 · 关闭 |

## 原因行契约（16 · 实现必须对齐）

- 芯片与说明**同一行**（`.reason-row`），禁止「芯片独占一行、选其他再出现说明」。
- 说明框始终渲染；`disabled` 当且仅当未选 `other`。
- 选中芯片：淡紫底 + 左侧 `--history` 条（对齐 `previous-detail.css` / ui-guideline §4.5.1）。
- 验收：APP-PREV-001 / APP-PREV-004。

保存跳转：`07-success.html?flow=previous&return=05-print-detail.html`（return 应对准真实来源页）。

从 **10 · 不再拥有** 进入时：成功「返回卡片详情」后再关闭官方卡片 → **08 我的卡册**（见 knowledge `dismiss-to-browse-list`）。

## 已否决方案（勿回退）

1. **有过的卡列表「回忆条」全宽行 + 内嵌三按钮** — 窄屏按钮换行、与已拥有 Tab 不一致；见 ADR-001。
2. **有过详情用 05 单行布局** — 原因与操作区空间不足；已改为同 10 的 edit 壳。
3. **有过流程复用品相 / AI 估值** — 与「实物不在手」语义冲突；见 ADR-002。
4. **原因说明仅在选「其他」时才挂载 DOM** — 与 mock `16` 不一致；说明始终在行内，仅用 `disabled`。

## Links

- [ui-guideline.md §4.4–4.8](../../ui-guideline.md)
- [ui-mockup/README.md](../../ui-mockup/README.md)
