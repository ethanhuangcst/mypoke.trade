# ADR-002: 有过副本的数据约束与单一详情页

## Status

Accepted

## Context

「有过」表示用户曾拥有但已不在手的卡片。产品需记录**为何不再拥有**，并支持重新拥有 / 再次想要 / 移除。曾考虑在有过流程中复用「已有」的品相选择与 AI 估值，但与「实物已不在手、无法对当前状态估价」的业务语义冲突；成功反馈若复用「已加入我的卡册 + 还有一张」也会误导用户。

## Decision

1. **有过副本字段约束**（`architecture.md` `card_copies`）：
   - 存储 `leave_reason_code`（`sold` | `lost` | `other`）+ 可选 `leave_note`（`other` 时必填）。
   - 可选 `custom_image_url`（回忆缩略图）。
   - **不**存储 `condition_code`；**不**创建 `valuations` 行。

2. **单一详情页 `16-previous-detail.html`**，三入口同一布局：
   - 官方卡片 ·「有过」→ `?mode=create`
   - 我的卡片 ·「不再拥有」→ `?mode=create`（可预填照片）
   - 有过的卡 Tab · 点卡片 → 查看态（默认可改原因）

3. **有过的卡列表合计**：顶栏为 **TCGdex 官方价快照之和**，非 AI 估值合计。

4. **保存成功反馈**（`07-success.html?flow=previous`）：
   - 文案：「已加入「有过的卡」」
   - 主按钮：**返回卡片详情**（`return` 参数指向来源，默认官方卡片）
   - 次按钮：去看看有过的卡
   - **不**展示「还有一张」

5. **重新拥有**：须走 `06` 加入已有 · 品相编辑，届时再选品相并触发估值。

## Rationale

- 无实物 → 无可靠品相与 AI 估值输入；列表展示官方市价即可满足「回忆收藏价值量级」参考。
- 单一 `16` 页避免「加入有过」与「查看有过」两套 UI 漂移。
- 成功反馈区分已有/有过，防止用户误以为卡片进入「已拥有」Tab。

## Consequences

- BFF 须拒绝对 `previously_owned` 副本写入 condition/valuation。
- 「不再拥有」与「从官方点有过」在 UI 上汇合，但服务端可能需区分创建 vs 自 owned 转换（替换既有有过记录逻辑仍适用）。
- 烟花成功组件需支持 `flow` 变体（紫边 + 不同 CTA），见 `screens.js`。

## Date

2026-08-09
