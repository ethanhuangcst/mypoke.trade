# MyPoke.trade — 系统架构

产品行为见 [`requirement.md`](./requirement.md)；技术选型与密钥约定见 [`tech-spec.md`](./tech-spec.md)。本文描述 **Web 应用 + 第三方 MCP + 自研 Agent + 自研 RAG** 的分层、数据流与边界。

面向中国大陆 / 香港；LLM 默认 DashScope（通义千问）。本阶段不做交易、支付或官方估值背书。

---

## 1. 架构目标

| 目标 | 含义 |
| --- | --- |
| 目录可浏览 | 未登录即可查 TCGdex 全库、搜索（含以图搜卡）、看官方卡片（印刷版详情） |
| 收藏可持久 | 已有 / 有过 / 想要副本存 PostgreSQL，按用户隔离 |
| AI 可估值 | poketrade-agent 结合品相、可选照片、市价与 Poke-RAG 给出非官方估值 |
| 故障可降级 | 单一上游（TCGdex / LLM / RAG）失败不得拖垮整站 |
| 时延可预期 | 软提示约 10s；组件就绪目标 ≤20s（见 tech-spec） |

**明确不做（MVP 反模式规避）：** 自训视觉模型、独立模型注册中心、Feature Store、分布式训练、实时全网爬虫 RAG。

---

## 2. 逻辑视图

```mermaid
flowchart TB
  subgraph client [Browser]
    UI[Next.js App Router UI]
  end

  subgraph bff [Next.js Server BFF]
    API[Route Handlers / Server Actions]
    Auth[Session Auth]
    Catalog[Catalog Service]
    Collection[Collection Service]
    Search[Search Service]
    AgentOrch[Agent Orchestrator]
    RagClient[RAG Retriever]
    McpClient[MCP Client]
  end

  subgraph ai [AI Runtime]
    Agent[poketrade-agent]
    Prompts[Versioned Prompts]
    LLM[DashScope Qwen Chat / Vision]
  end

  subgraph rag [Poke-RAG]
    Corpus[Versioned Knowledge Corpus]
    Embed[Embedding via DashScope]
    Store[Vector Index in PostgreSQL or dedicated store]
  end

  subgraph ext [External]
    TCGdexMCP[TCGdex MCP / API]
    Resend[Resend Email]
  end

  subgraph data [PostgreSQL]
    Users[(users sessions)]
    Copies[(card_copies)]
    Valuations[(valuations)]
    Media[(media refs)]
  end

  UI --> API
  API --> Auth
  API --> Catalog
  API --> Collection
  API --> Search
  API --> AgentOrch
  Catalog --> McpClient
  Search --> McpClient
  McpClient --> TCGdexMCP
  Collection --> Copies
  Collection --> Media
  Auth --> Users
  AgentOrch --> Agent
  Agent --> Prompts
  Agent --> LLM
  Agent --> RagClient
  Agent --> McpClient
  RagClient --> Store
  Embed --> Store
  Corpus --> Embed
  Auth --> Resend
  AgentOrch --> Valuations
```

**原则：**

1. **浏览器不直连** LLM、MCP、数据库或密钥。
2. **BFF 是唯一编排点**：鉴权、分页、缓存、错误码、i18n 消息 key 在此汇聚。
3. **Agent 无状态于请求**：状态写入 PostgreSQL；提示词与 RAG 语料纳入版本控制。
4. **MCP 只做工具边界**：目录 / 价格 /（可选）以图匹配查询；业务规则留在 Collection / Agent。

---

## 3. 物理与进程视图（MVP）

| 进程 / 服务 | 职责 | 部署形态 |
| --- | --- | --- |
| Next.js（Web + BFF） | UI、API、会话、编排 Agent/MCP/RAG | 单应用进程（本地 `make dev` / 云主机或容器） |
| PostgreSQL 17+ | 用户、副本、估值、会话；可选向量扩展 | 独立 DB（见 keys 中 `DATABASE_*`） |
| TCGdex MCP | 第三方目录与价格工具 | 由 BFF 出站调用（HTTP/stdio 按 MCP 实现选型） |
| DashScope | Chat / 多模态 / Embedding | SaaS API |
| Resend | 密码重置等事务邮件 | SaaS API |

MVP **不强制**拆独立 Agent Worker；估值在 BFF 请求路径内同步编排，遵守 ≤20s 目标与「显式一次重试」。若日后超时率升高，再将 Agent 抽为异步队列（见 §10）。

---

## 4. 分层职责

### 4.1 Web 应用（Presentation）

- App Router 页面：官方全集、系列总览、我的卡册、想要的卡、用户管理、登录回流
- 页头工具区：已登录为问候 + 黄底圆盘头像 + 登出 + **横向语言三钮**（始终展示 中/日/EN；见 APP-I18N-001 / ui-guideline）
- 控件视觉 token（实现时映射到 Tailwind / CSS 变量）：`--control-border`（navy 2px）、`--radius-control`（pill）、`--shadow-control` / `--shadow-card`；按钮、芯片、搜索、表单与语言开关共用（见 ui-guideline §2.3）
- 三套详情表面（需求强制分离）：
  - **官方卡片**（`05`）：纵向居中 `card-panel`（约 488px）；左官方图 · 右描述+卡片信息 · 底三按钮（已有/有过/想要）；无上传、无品相编辑
  - **我的卡片**（`10`）/ **加入已有 · 品相编辑**（`06`）：共用 `card-panel--edit`（约 548px）；上信息行（图+上传链接 / 描述+信息）· 分隔 · 下估值+品相列表；我的卡片底栏含保存更改 / 不再拥有 / **从我的卡册中移除** / 关闭
  - **有过的卡片**（`16`）：与 **10** 共用 `card-panel--edit` 壳；下方为**不再拥有的原因**（横向 `sold` / `lost` / `other` + 说明）；无品相、无 AI 估值；**加入有过**（`05` 点「有过」· `?mode=create`）、**查看**（`09` 点卡）、**不再拥有**（`10` 点按钮）均为同一页面
- React Query：服务端状态与分段加载；Zustand：轻量 UI 状态（弹层、回流 URL）
- 全部用户可见文案走 i18n（`zh-CN` 默认 / `ja` / `en`）
- 卡片图鉴正文：TCGdex **始终 `en`** → poketrade-agent 译为 UI locale（见需求「界面语言 vs 卡片内容语言」）

### 4.2 BFF / 应用服务

| 模块 | 职责 |
| --- | --- |
| Auth | 注册、登录、会话、密码重置（Resend）；回流 URL 与搜索条件恢复 |
| Catalog | 分段列表、筛选、系列总览、官方卡片（印刷版）；价格默认 USD |
| Search | 文本搜索、以图搜卡（未登录可用）；多候选消歧 |
| Collection | 副本 CRUD、状态机（已有多条；有过/想要各 ≤1；到手移除想要） |
| Agent Orchestrator | 组装估值输入 → 调 Agent → 持久化结果或标记估值不可用 |
| MCP Client | 统一超时、重试策略（用户显式重试优先）、错误映射 |
| RAG Retriever | top-k 检索、附带来源片段供 Agent 引用（不对用户伪称官方） |

### 4.3 第三方 MCP（TCGdex）

- **提供：** 卡牌目录、系列、图片 URL、市场价格（TCGPlayer USD / Cardmarket EUR）、短期趋势字段
- **不提供：** 用户品相枚举（产品侧使用 TCGPlayer 五档稳定码）
- **调用方：** Catalog、Search、Agent（取市价锚点）
- **失败：** 向上抛错；UI 占位 + 不拖垮已缓存/已存收藏数据

### 4.4 自研 Agent：`poketrade-agent`

**类型：** 请求内编排的工具增强型 LLM Agent（非长期自治 Agent）。

```mermaid
sequenceDiagram
  participant UI
  participant Orch as AgentOrchestrator
  participant Agent as poketrade-agent
  participant RAG as Poke-RAG
  participant MCP as TCGdex_MCP
  participant LLM as DashScope
  participant DB as PostgreSQL

  UI->>Orch: POST valuation (copyId, condition, optional image)
  Orch->>DB: load copy + user scope
  Orch->>Agent: ValuationRequest
  Agent->>MCP: get card pricing USD
  Agent->>RAG: retrieve condition/pricing knowledge
  alt has custom image
    Agent->>LLM: vision + structured prompt
  else no image
    Agent->>LLM: text condition + market + RAG
  end
  LLM-->>Agent: structured grade notes + value USD
  Agent-->>Orch: ValuationResult or Error
  Orch->>DB: save valuation or null + error code
  Orch-->>UI: result / retryable error keys
```

| 能力 | 输入 | 输出 |
| --- | --- | --- |
| 建议品相 | 自定义图、品相枚举约束、可选 RAG | 建议 `condition_code`（供 UI 预填；用户可改） |
| 估值 | 印刷版 ID、**用户最终品相码**、可选自定义图、TCGdex 市价、RAG | 估值 USD、摘要、来源时间、免责 key；不得回写覆盖用户已选手动品相 |
| 翻译 | 源文本 + `source_locale` + `target_locale`（`en`/`zh-CN`/`ja`）；可含卡字段或 RAG 片段 | 译文 + 非官方标记；保留数字/编号/URL/稳定码；失败显式错误 |

**约束：**

- 提示词：独立文件、纳入 Git（可按任务拆分 `suggest-condition.md` / `valuation.md` / `translate-card.md`）
- 上传成功后 UI 须提示「AI 图像识别自动甄别品相、用户可改」（见需求）
- 官方卡片展示路径：`Catalog → TCGdex en → (optional) Translate → UI`；禁止用 TCGdex `ja` 卡池替代翻译以规避 ID 不一致
- 禁止静默成功；禁止「Timeout」用户文案；约 10s 软提示，≤20s 就绪目标
- 每条用户触发路径最多 **一次** 显式重试
- 估值失败仍允许保存副本（估值为空，总价值不计该项）

### 4.5 自研 RAG：`Poke-RAG`

| 层级 | MVP 选择 |
| --- | --- |
| 语料 | 仓库内版本化 Markdown / JSON（品相标准、估价注意、非官方免责、常见瑕疵） |
| 切块 | 按标题/固定 token 切块，元数据含 `source_id`、`locale` |
| Embedding | DashScope embedding（与 chat 同区可用） |
| 索引 | 优先 PostgreSQL + `pgvector`（少运维）；量上来再评独立向量库 |
| 检索 | 查询 = 品相码 + 卡类别/稀有度线索 + 用户问题摘要；top-k（建议 3–8） |
| 更新 | 人工 PR 更新语料 → 构建脚本重嵌；**非**实时爬全网 |

Agent 必须能在结果中区分：**市场快照（MCP）** vs **知识摘录（RAG）** vs **模型推断（LLM）**。

---

## 5. 核心数据流

### 5.1 未登录浏览与搜索

```text
UI → Catalog/Search API → MCP Client → TCGdex
                ↓
         分段页 / 游标
                ↓
    官方卡片（官方图 + USD 价 + 描述/信息）
```

以图搜卡：上传 → BFF 暂存/处理缩略图 → MCP 或视觉匹配工具 → 候选印刷版列表 → 用户消歧。

### 5.2 登录回流

```text
受保护动作 → 302/客户端跳转登录?next=<returnUrl>
登录成功 → 恢复 returnUrl（含搜索 query / 印刷版 id）
```

`returnUrl` 仅允许站内相对路径，防开放重定向。

### 5.3 收藏状态机（服务端强制）

```mermaid
stateDiagram-v2
  [*] --> Owned: create_owned
  [*] --> PreviouslyOwned: create_previously_owned
  [*] --> Wanted: create_wanted
  Owned --> PreviouslyOwned: mark_no_longer_owned
  PreviouslyOwned --> Owned: re_own
  PreviouslyOwned --> Wanted: want_again
  Wanted --> Owned: already_own_flow
  Wanted --> [*]: remove_want
  Owned --> [*]: delete_owned
  PreviouslyOwned --> [*]: delete_previously_owned

  note right of Wanted
    max 1 per printing per user
    already_own removes Wanted
  end note
  note right of PreviouslyOwned
    max 1 per printing per user
    replace on conflict
  end note
  note right of Owned
    many copies per printing
  end note
```

角标（官方全集）：对当前用户布尔聚合 `has_owned | has_previously_owned | has_wanted`。

### 5.4 估值与总价值

- 卡册总价值 = 各副本 **估值** 之和（USD）；缺估值不计
- 想要总价值 = 各卡 **官方价快照** 之和（USD）；缺价不计
- 展示层永远标注非官方、带来源时间

---

## 6. 数据模型（逻辑）

```text
users
  id, email, password_hash, display_name, avatar_url, experience_level, locales...

sessions / password_reset_tokens
  ...

card_copies
  id, user_id, tcgdex_card_id, status(owned|previously_owned|wanted)
  condition_code (owned only; null for previously_owned & wanted)
  custom_image_url (nullable; forbidden for wanted)
  leave_reason_code (previously_owned only: sold|lost|other)
  leave_note (nullable; required when leave_reason_code=other)
  created_at, updated_at
  UNIQUE (user_id, tcgdex_card_id) WHERE status = wanted
  UNIQUE (user_id, tcgdex_card_id) WHERE status = previously_owned
  -- owned: no uniqueness on card_id (multiple rows allowed)

valuations
  id, copy_id, amount_usd, currency='USD'
  summary, sources_json, model_meta, status(ok|unavailable|error)
  created_at
  -- only for status=owned; previously_owned & wanted have no valuation rows

price_snapshots (optional cache)
  tcgdex_card_id, payload_json, fetched_at, source
```

媒体文件：对象存储或受控本地/云盘路径；DB 只存引用。密钥永不入库明文。

---

## 7. API 边界（BFF 约定）

| 区域 | 示例 | 鉴权 |
| --- | --- | --- |
| 目录 | `GET /api/catalog/cards?cursor=` | 公开 |
| 搜索 | `GET /api/search?q=` · `POST /api/search/image` | 公开 |
| 印刷版 | `GET /api/cards/:tcgdexId` | 公开 |
| 角标 | `GET /api/me/badges?ids=` | 登录（未登录返回空） |
| 副本 | `POST/PATCH/DELETE /api/me/copies...` | 登录 |
| 估值 | `POST /api/me/copies/:id/valuate` | 登录 |
| 账户 | register / login / logout / reset | 混合 |

错误响应：稳定 `code` + i18n `messageKey`；不向客户端泄露上游堆栈或 API Key。

---

## 8. 缓存与性能

| 数据 | 策略 |
| --- | --- |
| TCGdex 目录页 | 短 TTL HTTP/服务端缓存；**必须**带 `fetched_at`；禁止标「实时」 |
| 卡牌详情 / 价格 | 按卡缓存；失效后后台或请求时刷新 |
| 用户副本列表 | 以 DB 为准；分段加载 |
| RAG 向量 | 语料版本号变更时全量/增量重嵌 |
| LLM | 不对同一估值请求自动并发重复调用 |

列表一律 **分段加载**（页或游标），禁止一次性拉全库。

独立 UI 块并行请求、流式就绪；慢块不阻塞收藏只读数据展示。

---

## 9. 安全与信任边界

```text
Untrusted: Browser, uploaded images, returnUrl, MCP/LLM outputs
Trusted:   BFF session, PostgreSQL, server env secrets
```

- 密钥仅 `.env.local` / 部署密钥；禁止 `NEXT_PUBLIC_*` 暴露 LLM/DB/MCP 机密
- 上传图：类型/大小限制；服务端缩小后再送多模态（见 tech-spec 图像调优）
- MCP/LLM 输出视为不可信：结构化校验（Zod）后再入库
- 多租户：所有副本/估值查询带 `user_id`；服务端强制，不靠隐藏按钮
- AI 文案强制免责：非 Pokémon Company / 店铺 / 平台官方估值

---

## 10. 可观测性与演进

### MVP

- 结构化日志：`request_id`、上游（mcp/llm/rag）、延迟、错误码
- 估值成功率、P95 延迟、MCP 失败率（可先日志聚合）

### 下一阶段（有证据再上）

| 触发 | 演进 |
| --- | --- |
| 估值常 >20s 或阻塞请求线程 | Agent 异步队列 + 副本上 `valuation_status` 轮询/推送 |
| RAG 语料与 QPS 上升 | 独立向量服务；检索与写入分离 |
| 多 Agent / 多工具 | 引入轻量工具注册表；仍避免过早上完整 Model Registry |
| 需要 A/B 提示词 | 提示词版本号 + 估值 `model_meta` 已预留字段即可起步 |

---

## 11. 目录建议（实现时）

```text
app/                    # Next.js UI + route handlers
src/
  server/
    auth/
    catalog/
    collection/
    search/
    mcp/                # TCGdex MCP client
    agent/              # poketrade-agent orchestrator + tools
    rag/                # retrieve + ingest scripts
  prompts/              # versioned agent prompts
knowledge/              # Poke-RAG corpus (git)
specs/                  # requirement / tech / architecture
```

---

## 12. 架构决策摘要

| 决策 | 选择 | 理由 |
| --- | --- | --- |
| 应用形态 | Next.js 单体 BFF | 匹配现有栈；密钥不出浏览器 |
| 目录数据 | 第三方 TCGdex MCP | 不自建图鉴库 |
| 用户数据 | PostgreSQL | 与 tech-spec 一致；可扩 pgvector |
| AI | 自研 Agent + DashScope | 大陆/香港可用；提示词可审计 |
| 知识 | 自研版本化 RAG | 可控、可验收；非全网爬虫 |
| 推理模式 | 同步请求内编排 | MVP 简单；超时策略已定义 |
| 价格 | 默认 USD | 与 TCGPlayer 锚点一致 |

---

## 13. 相关文档

- [`requirement.md`](./requirement.md) — 业务需求与状态机
- [`tech-spec.md`](./tech-spec.md) — 栈、密钥、时延、地区限制
- [`keys.cn.example.md`](./keys.cn.example.md) — 环境变量模板
