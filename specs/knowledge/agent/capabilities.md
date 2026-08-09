# poketrade-agent 能力与 App 调用对照

related:

- [requirement.md](../../requirement.md)（§ poketrade-agent）
- [agent/agent-design.md](../../agent/agent-design.md)
- [architecture.md](../../architecture.md)（§4.4）
- [story-mapping.md](../../story-mapping.md)（Agent 部分）

Updated: 2026-08-09

能力编号 **仅供引用**，不表示实现或交付优先级。工具顺序由模型在短循环中决定（见 agent-design）。

## 能力目录

| ID | 能力 | 实现要点 | 故事 |
| --- | --- | --- | --- |
| C1 | 读卡（视觉抽取） | 多模态 LLM 从照片读出可检索线索 | AGT-VISION-001 |
| C2 | 目录定位 | TCGdex MCP：匹配印刷版 / 图鉴 / USD 市价 | AGT-MCP-001 |
| C3 | 知识检索 | Poke-RAG top-k 片段 | AGT-RAG-001 |
| C4 | 品相识别 | 多模态 LLM → 五档稳定码（建议） | AGT-COND-001 |
| C5 | 估价 | LLM + 品相 + TCGdex + RAG（可选照片） | AGT-VAL-001/002 |
| C6 | 翻译 | en ↔ zh-CN ↔ ja | AGT-TR-001 |

## App 调用点（task）

| App 功能 | task | 涉及能力 | WebApp 故事 |
| --- | --- | --- | --- |
| 以图搜卡 | `image_search` | C1、C2 | APP-SRCH-002 |
| 加入已有 · 建议品相 | `suggest_condition` | C4（可选 C3） | APP-OWN-004 |
| 加入已有 · 估价 | `valuate` | C2、C3、C5 | APP-OWN-003 · APP-VAL-001 |
| 官方卡片正文翻译 | `translate` | C6 | APP-PRNT-003 |

## 非调用（对照）

- 文字目录 / 文字搜索：BFF 可直调 TCGdex MCP，不必经 Agent
- 有过副本：不触发 C4 / C5
- 想要副本：无品相、无估值
