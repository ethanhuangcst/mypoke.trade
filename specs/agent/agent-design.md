# poketrade-agent — 技术设计

**状态：** 草案（2026-08-09）  
**需求：** [`requirement.md`](../requirement.md)「poketrade-agent」  
**架构：** [`architecture.md`](../architecture.md) §4.4；三服务决策 [`ADR-006`](../adr/ADR-006-three-independent-services.md)  
**RAG：** [`rag/rag-design.md`](../rag/rag-design.md)（独立服务 · C3）  
**故事：** [`story-mapping.md`](../story-mapping.md) Agent 部分  
**对照：** [`knowledge/agent/capabilities.md`](../knowledge/agent/capabilities.md)

本文描述 **独立 Agent 服务** 的 harness（工具 + 知识 + 短循环），不规定里程碑或实现优先级。能力编号仅供引用。

---

## 1. 概述

`poketrade-agent` 是 **独立部署的服务**（进程 / 容器），提供 Task HTTP API。其内为请求作用域的 **工具增强型 LLM Agent**：模型看到任务目标、上下文与可用工具后，自行决定调用工具或结束。代码只提供循环与工具执行，**不**把业务编成固定状态机 DAG。

**不**与 Next.js WebApp 同进程；**不**持有用户业务库写权限。

```text
LOOP:
  Model sees: task goal + context + tool schemas (+ prior tool results)
  Model decides: call tool(s) OR finish with structured response
  If tool: execute → append truncated result → continue
  If finish: validate schema → return HTTP response to WebApp
```

```text
┌──────────────────────────────────────────────────────────────┐
│ Browser                                                      │
└────────────────────────────┬─────────────────────────────────┘
                             │ HTTPS
┌────────────────────────────▼─────────────────────────────────┐
│ Service 1 · mypoke-web                                       │
│   鉴权 · 装载副本/图片 · 选 task · HTTP 调 Agent               │
│   校验结果 · 写 App DB / 返回 i18n 错误码                      │
└────────────────────────────┬─────────────────────────────────┘
                             │ 内网 + 服务凭证
┌────────────────────────────▼─────────────────────────────────┐
│ Service 2 · poketrade-agent                                  │
│   Task API · harness · prompts · DashScope                   │
│   Tools: read_card · tcgdex_* · poke_rag(HTTP) · finish_*    │
└───────┬──────────────────┬──────────────────┬────────────────┘
        │                  │                  │
   DashScope VL/Chat   TCGdex MCP     Service 3 · poke-rag
```

**设计原则（agent-builder）**

| 原则 | 在本项目中的含义 |
| --- | --- |
| 模型即 Agent | 工具顺序由模型决定；WebApp 只设任务目标与硬边界 |
| 服务独立 | Agent 可单独扩缩/发布；密钥与 Web 会话分离（ADR-006） |
| 能力原子 | 3–6 个工具即可覆盖 C1–C6；缺了再加 |
| 知识按需 | 经 **HTTP** 调 RAG 服务；免责与品相枚举短注入 |
| 上下文珍贵 | 截断 MCP/RAG JSON；视觉用缩略图 |
| 约束聚焦 | 无 DB 写工具；禁止官方口吻；限制 tool 轮次与墙钟 |
| 信任边界 | 印刷版消歧、最终品相、是否无估值保存 → **用户**（经 WebApp） |

---

## 2. 在系统中的位置

| 模块 | 职责 | 与 Agent 服务关系 |
| --- | --- | --- |
| mypoke-web Catalog / 文字 Search | 列表、筛选、文字搜 | Web **直调** TCGdex；不经 Agent |
| mypoke-web 以图搜 / 已有 / 翻译 | 产品 UX | **HTTP** → Agent tasks |
| poke-rag | 知识检索 | Agent 工具 C3 **HTTP 客户端**（非同进程） |
| TCGdex MCP | 目录与 USD | Agent 出站 C2；Web 亦可直调 |
| App PostgreSQL | 用户数据 | **仅 Web** 读写；Agent 无凭证 |
| DashScope Chat/Vision | 推理 | **仅 Agent** 持有（Embedding 在 RAG 服务） |

---

## 3. 能力与工具映射

需求能力（C1–C7）映射为 **可调用工具**。工具是原子的；一次 Agent 运行可调用零到多次。

| 能力 | 工具名（建议） | 类型 | 输入（要点） | 输出（要点） |
| --- | --- | --- | --- | --- |
| C1 | `read_card_from_image` | LLM 多模态（可由 harness 封装为单次 VL 调用） | 图片引用（已缩略）、可选提示 | 结构化线索：`name`, `localId`, `setHint`, `rarityHint`, `finishHint`, `rawText[]`, `confidence` |
| C2 | `tcgdex_search_cards` | MCP / HTTP | `name` / `localId` / set 过滤等 | 候选 `CardBrief[]`（id, localId, name, image） |
| C2 | `tcgdex_get_card` | MCP / HTTP | `cardId`（如 `base1-4`） | 图鉴字段、系列、USD 市价与更新时间 |
| C3 | `poke_rag_retrieve` | **HTTP → poke-rag** `/v1/retrieve` | `query` 或 `tcgdex_card_id` + topics / condition | top-k 片段：`text`, `source_id`, `score` |
| C4 | （推理 +）`finish_condition_suggestion` | 结束工具 | — | `condition_code`, `rationale`, `disclaimer_key` |
| C5 | （推理 +）`finish_valuation` | 结束工具 | — | `value_usd`, `summary`, `sources`（mcp/rag/llm）, `disclaimer_key` |
| C6 | `finish_translation` | 结束工具（或单次 chat） | 字段 map + locales | 译文字段 map；保留数字/码/URL |
| C7 | （推理 +）`finish_listing_estimate` | 结束工具 | — | `value_usd`, `currency: "USD"`, `summary`, `sources`（rag/llm；mcp 仅作「确认无挂牌」）, `price_source: "ai"`, `disclaimer_key` |
| — | `finish_image_search` | 结束工具 | — | `candidates[]`, `clues`（`image_search`） |

说明：

- **C4 / C5 / C6 / C7** 的「结束工具」强制模型交付 **可校验 JSON**，避免自由散文充当 API 契约。
- **C5 vs C7：** C5（`valuate`）面向**用户副本品相**；C7（`estimate_listing`）面向**印刷版挂牌缺失**。二者不得混用同一结束工具语义。
- **C1** 可作为显式工具，或由 harness 在 `image_search` / `suggest_condition` 任务开头注入一次 VL 结果（仍算能力 C1，不剥夺模型后续再读图的可能——若模型请求且预算允许）。
- **不要**再拆「规划子 Agent / 多 Agent 联邦」，除非实测上下文被探索污染。

---

## 4. App 任务（task goals）

WebApp 每次 HTTP 调用传入一个 **task**。下列任务与需求「App 调用功能」一一对应；**并列关系，无优先级**。

### 4.1 `image_search`

| 项 | 内容 |
| --- | --- |
| 触发 | 搜索页上传卡片照片 |
| 目标 | 返回 TCGdex 印刷版候选列表供 UI 消歧 |
| 典型工具 | `read_card_from_image`, `tcgdex_search_cards`, `tcgdex_get_card` |
| 成功输出 | `{ candidates: [{ id, name, localId, set, image, score? }], clues }` |
| 失败 | 无线索 / 无匹配 → 可映射的错误码；UI 空态 + 改文字搜索 |
| 不负责 | 替用户选定唯一印刷版 |

### 4.2 `suggest_condition`

| 项 | 内容 |
| --- | --- |
| 触发 | 加入已有 · 自定义照片上传成功 |
| 目标 | 建议五档品相稳定码，供选择器预填 |
| 典型工具 | VL 读图、可选 `poke_rag_retrieve`（condition.*）、`finish_condition_suggestion` |
| 成功输出 | `{ condition_code, rationale?, disclaimer_key }` |
| 失败 | 可手选；不阻断保存 |
| 不负责 | 写入最终品相；官方鉴定表述 |

### 4.3 `valuate`

| 项 | 内容 |
| --- | --- |
| 触发 | 加入已有 / 我的卡片 · 品相已确定（含用户修改后刷新） |
| 目标 | 非官方参考估值 USD（**副本**，含品相） |
| 必含输入 | `tcgdex_card_id`, **用户最终** `condition_code`；可选自定义图 |
| 典型工具 | `tcgdex_get_card`, `poke_rag_retrieve`, （可选再看图）、`finish_valuation` |
| 成功输出 | `{ value_usd, currency: "USD", summary, sources: { mcp, rag, llm }, updated_at?, disclaimer_key }` |
| 失败 | 可重试一次；副本可无估值保存 |
| 硬约束 | **不得**在结果中要求 UI 改写用户品相；冲突时以用户品相 + MCP 价锚为准 |
| 排期 | **M06** / 有图 **M09** |

### 4.4 `estimate_listing`（未来 M11）

| 项 | 内容 |
| --- | --- |
| 触发 | Web 确认 TCGdex **无** USD 挂牌后（目录/官方卡片市价位）；异步，不阻塞首屏 |
| 目标 | 印刷版 **参考市价 USD**，并固定 `price_source: "ai"` |
| 必含输入 | `tcgdex_card_id`；**不传** `condition_code`（与 `valuate` 区分） |
| 典型工具 | `tcgdex_get_card`（核对仍无挂牌）、`poke_rag_retrieve`（市价/可比卡语境）、`finish_listing_estimate` |
| 成功输出 | `{ value_usd, currency: "USD", summary, sources: { rag, llm, mcp_listing: null }, price_source: "ai", disclaimer_key }` |
| 失败 | 可重试一次；UI 保持「暂无价格」 |
| 硬约束 | 若 C2 读到非空 USD 挂牌 → **拒绝估算**（错误码如 `LISTING_EXISTS`），由 Web 改用挂牌价；表述不得像市场挂牌/官方价；**不得**用本结果覆盖已有 `priceSource=tcgdex` |
| 排期 | **M11**（依赖 M06 RAG 基线） |

### 4.5 `translate`

| 项 | 内容 |
| --- | --- |
| 触发 | 官方卡片 · locale ∈ {`zh-CN`,`ja`}；或 RAG 片段需对齐 locale |
| 目标 | 字段级互译 `en`↔`zh-CN`↔`ja` |
| 典型工具 | 单次/短循环 chat + `finish_translation` |
| 成功输出 | 与输入同形状的字段 map |
| 失败 | 回退英文 + 错误提示 |
| 硬约束 | 不译造价格数字、卡号、稳定码、URL；不编造图鉴事实 |

---

## 5. Harness 循环

### 5.1 伪代码

```text
function run_agent(task, input, tools, limits):
  messages = [system(task), user(input)]
  for step in 1..limits.max_tool_rounds:
    response = llm(messages, tools)
    if response.finish_tool:
      result = validate(response.payload, task.schema)
      return Ok(result) or Err(schema)
    if response.tool_calls:
      for call in response.tool_calls:
        raw = execute(call)
        messages.append(tool_result(call.id, truncate(raw)))
      continue
    return Err(no_structured_finish)
  return Err(max_rounds)
```

### 5.2 限制（硬边界，非优先级）

| 限制 | 建议默认 | 目的 |
| --- | --- | --- |
| `max_tool_rounds` | 每任务 4–8 | 防止空转 |
| 墙钟 | 与 tech-spec 出站超时一致（约 25s HTTP；UI 就绪目标 ≤20s） | 可预期时延 |
| 图片 | 服务端长边约 1024px 再送 VL | 降耗时/费用 |
| MCP/RAG 回传 | 截断字段、限制候选条数（如 search top 20） | 保护 context |
| 用户重试 | 显式一次 | 禁止自动循环重试 |
| 权限 | 无 DB 写工具；无任意 URL 抓取 | 安全边界 |

### 5.3 System / Task prompt

- **System（短）：** 角色、禁止官方口吻、必须用结束工具交付、区分 mcp/rag/llm 来源。
- **Task prompt（按任务文件）：** 目标、输入字段说明、成功/失败形状、品相枚举表（C4/C5）、locale 规则（C6）。
- 文件纳入 Git（示例名，可调整）：

| 文件 | 用途 |
| --- | --- |
| `src/prompts/agent-system.md` | 共用 system |
| `src/prompts/task-image-search.md` | `image_search` |
| `src/prompts/task-suggest-condition.md` | `suggest_condition` |
| `src/prompts/task-valuate.md` | `valuate` |
| `src/prompts/task-estimate-listing.md` | `estimate_listing`（M11） |
| `src/prompts/task-translate.md` | `translate` |

运行时由 `src/agent/prompts.ts` 加载并组装 harness messages；finish payload 由 `src/agent/schemas.ts`（Zod）校验。

对应故事：`AGT-PRMPT-001`。

---

## 6. 知识

| 知识 | 加载方式 |
| --- | --- |
| 品相五档稳定码与标签 | Task prompt 短表（C4/C5 必需） |
| 非官方免责 | System 固定句 + `finish_*` 强制 `disclaimer_key` |
| 品相标准、价格语义、变体、真伪注意 | **`poke_rag_retrieve`（C3）** 按需；见 [`rag/rag-design.md`](../rag/rag-design.md) |
| TCGdex 结构化事实与 USD | **`tcgdex_*`（C2）**；不以 RAG 替代牌价 |
| 翻译术语习惯 | Task prompt + 少量 glossary；不整本塞入 |

原则：**可用、非强制**。RAG 空结果或超时 → 估价（C5）可降级为 MCP 锚 + LLM，并标记 `rag: unavailable`；市价估算（C7）在无挂牌且无 RAG 时可仅 LLM，但须标记 `rag: unavailable` 且仍带 `price_source: "ai"`。  
**MVP 闭环：** 须真实调用 poke-rag；禁止用 stub 检索冒充 C3 已接通（[`mvp-plan.md`](../mvp-plan.md) §0）。运行时真实空/超时降级仍合法。  
**C7 补充：** RAG 语料应逐步覆盖「稀有度/年代可比」「无挂牌卡注意事项」等主题；不以 RAG 伪造 TCGdex 挂牌 ID。

---

## 7. 上下文与 I/O

### 7.1 Orchestrator → Agent（逻辑输入）

```text
{
  task: "image_search" | "suggest_condition" | "valuate" | "estimate_listing" | "translate",
  locale: "zh-CN" | "ja" | "en",
  image_ref?: string,          // 对象存储 key 或临时 URL（服务端可访问）
  tcgdex_card_id?: string,
  condition_code?: string,     // valuate：用户最终品相；estimate_listing 禁止传
  fields?: Record<string, string>,  // translate
  copy_id?: string,            // 仅供 Orch 写库；可不注入模型
  corpus_version?: string      // RAG 对齐
}
```

### 7.2 Agent → Orchestrator（逻辑输出）

按 task 使用 §4 成功输出；统一错误：

```text
{
  ok: false,
  error_code: "NO_MATCH" | "VISION_FAILED" | "MCP_FAILED" | "RAG_FAILED"
            | "LLM_FAILED" | "SCHEMA_INVALID" | "DEADLINE",
  retryable: boolean,
  message_key: string          // i18n；禁止 Timeout 字面
}
```

### 7.3 来源标注（估价等）

```text
sources: {
  mcp: { card_id, price_usd?, updated_at? },
  rag: { source_ids: string[], unavailable?: boolean },
  llm: { model?, notes? }
}
```

---

## 8. 与上下游的契约

### 8.1 WebApp（调用方）

- 浏览器 **永不** 持有 LLM / MCP / DB / Agent / RAG 密钥。
- WebApp：用户鉴权 → 解析图片 → **HTTP** `POST /v1/tasks/{task}` → Zod 校验 → 写估值/回传候选。
- 估值失败仍允许保存副本（需求「估值失败 / 超时」）。
- 服务间认证：共享 secret / mTLS（实现期选定）；Agent 端口不对公网。

### 8.2 TCGdex MCP（C2）

- 搜索：按名/号等过滤；详情：按 id 取市价。
- 失败向上抛；Agent 映射为 `MCP_FAILED` / 空候选。
- 产品默认 **en** 卡池与 USD（与需求一致）。

### 8.3 poke-rag 服务（C3）

- Agent 经 HTTP 同步 `retrieve`（或读 RAG 侧缓存，见 rag-design）。
- 超时/空：降级，不假装已引用。
- **禁止**在 Agent 进程内嵌向量检索实现。

### 8.4 DashScope

- 对话与多模态按 [`tech-spec.md`](../tech-spec.md)；图像先缩略再送 VL。
- 出站超时高于 UI 就绪目标；UI 约 10s 软提示。

---

## 9. 安全与合规

- 上传图不可信；类型/大小校验在 **WebApp**；Agent 只收已校验 `image_ref`。
- MCP / LLM / RAG 输出须结构化校验；**落库仅 WebApp**。
- 禁止工具：shell、任意爬虫、SQL、覆盖 `condition_code` 的写库接口。
- 不得声称官方鉴定/估值/译文。
- Agent **无** `user_id` 业务行访问；不接收跨用户数据。

---

## 10. 可观测性

建议记录（不含密钥与完整卡图）：

- `task`, `latency_ms`, `tool_rounds`, `tool_names[]`
- `error_code`, `retryable`
- `model`, `corpus_version`, `tcgdex_card_id`（若有）
- 估价：`value_usd`, `rag_unavailable`

用于验收时延目标与失败率，不用于训练用户隐私数据外泄。

---

## 11. 明确不做

- 自训视觉/估价模型、Feature Store、分布式训练
- 实时全网爬虫作为 Agent 工具
- 长期会话自治 Agent、多 Agent 编排平台（除非日后上下文污染被迫拆分）
- 将 Agent **重新嵌入** Next.js 同进程作为永久架构（违背 ADR-006）
- 用 TCGdex `ja` 卡池替代 C6 翻译以规避 ID 问题
- 在本文中规定 M01–M10 或「先做哪条能力」（优先级属 [`mvp-plan.md`](../mvp-plan.md)，不属本设计）

---

## 12. 相关故事与文档

| 文档 / ID | 角色 |
| --- | --- |
| `requirement.md` § poketrade-agent | 产品需求 |
| `architecture.md` §4.4 | 系统摘要 |
| `rag/rag-design.md` | C3 实现 |
| `tech-spec.md` | LLM/时延/密钥 |
| AGT-VISION-001 … AGT-PRMPT-001 · AGT-QUAL-001 | Agent 故事（含非功能样例训练） |
| [`agent-ac.md`](./agent-ac.md) | Gherkin 验收标准 |
| [`train-by-exemplars.md`](./train-by-exemplars.md) | AGT-QUAL-001 离线训练计划 |
| [`../test-strategy.md`](../test-strategy.md) §7 | Agent 自动化测试策略 |
| [`../adr/ADR-006-three-independent-services.md`](../adr/ADR-006-three-independent-services.md) | 三服务边界 |
| [`../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md`](../adr/ADR-019-few-shot-visual-exemplars-condition-grading.md) · [`../adr/ADR-023-few-shot-visual-exemplars-image-search.md`](../adr/ADR-023-few-shot-visual-exemplars-image-search.md) | few-shot 样例决策 |
| APP-SRCH-002 · APP-OWN-003/004 · APP-VAL-001 · APP-PRNT-003 | App 调用方 |

验收标准见 [`agent-ac.md`](./agent-ac.md)；测试策略见 [`../test-strategy.md`](../test-strategy.md)；本文不预设交付顺序。
