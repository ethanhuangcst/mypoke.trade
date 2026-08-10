# MyPoke.trade — 系统架构

产品行为见 [`requirement.md`](./requirement.md)；技术选型与密钥约定见 [`tech-spec.md`](./tech-spec.md)。本文描述 **三个独立服务**（WebApp · Agent · RAG）+ 第三方 MCP 的分层、数据流与边界。决策见 [`adr/ADR-006-three-independent-services.md`](./adr/ADR-006-three-independent-services.md)。

面向中国大陆 / 香港；LLM 默认 DashScope（通义千问）。本阶段不做交易、支付或官方估值背书。

---

## 1. 架构目标

| 目标 | 含义 |
| --- | --- |
| 目录可浏览 | 未登录即可查 TCGdex 全库、搜索（含以图搜卡）、看官方卡片（印刷版详情） |
| 收藏可持久 | 已有 / 有过 / 想要副本存 PostgreSQL，按用户隔离 |
| AI 可辅助 | 独立 **Agent 服务**：读卡 / TCGdex / 调 RAG / 品相 / 估价 / 翻译 |
| 知识可检索 | 独立 **RAG 服务**：版本化语料、索引、retrieve / prefetch |
| 故障可降级 | Web / Agent / RAG / TCGdex / LLM 任一失败不得拖垮整站可浏览面 |
| 时延可预期 | 软提示约 10s；组件就绪目标 ≤20s（见 tech-spec） |
| 服务可独立演进 | 三服务独立进程、独立发布与扩缩（ADR-006） |
| MVP 闭环须真实 | M01–M11；**该期路径所用** TCGdex / LLM / Agent / RAG 须真实，禁止 mock/stub 冒充（[`mvp-plan.md`](./mvp-plan.md) §0） |

服务边界与反 stub 原则见 [`ADR-006`](./adr/ADR-006-three-independent-services.md)。

---

## 2. 逻辑视图（三服务）

```mermaid
flowchart TB
  subgraph client [Browser]
    UI[Next.js App Router UI]
  end

  subgraph web [Service 1 · mypoke-web]
    API[BFF Route Handlers]
    Auth[Session Auth]
    Catalog[Catalog]
    Collection[Collection]
    Search[Search]
    AgentClient[Agent HTTP Client]
    RagClientWeb[RAG HTTP Client]
    McpWeb[MCP Client catalog]
  end

  subgraph agentSvc [Service 2 · poketrade-agent]
    AgentAPI[Task HTTP API]
    Harness[Agent Harness Loop]
    Prompts[Versioned Prompts]
    McpAgent[MCP Client C2]
    RagClientAgent[RAG HTTP Client C3]
  end

  subgraph ragSvc [Service 3 · poke-rag]
    RagAPI[Retrieve / Prefetch API]
    Retriever[Retriever]
    IndexJob[Build-index Job]
    Corpus[Versioned Corpus]
  end

  subgraph ext [External]
    TCGdexMCP[TCGdex MCP / API]
    LLM[DashScope Chat / Vision]
    Embed[DashScope Embedding]
    Resend[Resend Email]
  end

  subgraph data [Data]
    AppDB[(PostgreSQL app: users copies valuations)]
    RagDB[(PostgreSQL rag: chunks pgvector)]
  end

  UI --> API
  API --> Auth
  API --> Catalog
  API --> Collection
  API --> Search
  Catalog --> McpWeb
  Search --> McpWeb
  McpWeb --> TCGdexMCP
  Collection --> AppDB
  Auth --> AppDB
  Auth --> Resend

  API --> AgentClient
  AgentClient --> AgentAPI
  AgentAPI --> Harness
  Harness --> Prompts
  Harness --> LLM
  Harness --> McpAgent
  McpAgent --> TCGdexMCP
  Harness --> RagClientAgent
  RagClientAgent --> RagAPI

  API --> RagClientWeb
  RagClientWeb --> RagAPI
  RagAPI --> Retriever
  Retriever --> RagDB
  IndexJob --> Embed
  IndexJob --> RagDB
  Corpus --> IndexJob
```

**原则：**

1. **浏览器只访问 WebApp**；不直连 Agent、RAG、LLM、MCP、数据库或密钥。
2. **三服务边界不可合并为长期架构**：WebApp 负责产品会话与业务落库；Agent 负责推理循环；RAG 负责知识检索与索引。
3. **WebApp BFF** 汇聚鉴权、分页、用户错误码、i18n message key，并作为 Agent/RAG 的调用方（服务凭证）。
4. **Agent 无用户业务库写权限**：返回结构化结果；WebApp 写入 `valuations` / 展示候选。
5. **MCP 只做工具边界**：WebApp（目录/文字搜）与 Agent（C2）均可调用；业务规则留在 WebApp Collection / Agent prompts。
6. **RAG 语料与索引** 由 RAG 服务所有；Agent 仅经 HTTP 取 top-k。

---

## 3. 物理与进程视图

| 进程 / 服务 | 职责 | 部署形态 |
| --- | --- | --- |
| **mypoke-web** | UI + BFF：会话、目录、收藏、调 Agent/RAG、用户 PostgreSQL | 独立进程 / 容器（`make dev` 起 Web；`make up` 起全栈） |
| **poketrade-agent** | Task API + harness + DashScope + TCGdex MCP + 调 RAG | **独立**进程 / 容器 |
| **poke-rag** | Retrieve / prefetch API + build-index + 向量库 | **独立**进程 / 容器 |
| PostgreSQL | 建议：**app** 库与 **rag** 库（或同实例不同 database/schema）逻辑分离 | 独立 DB |
| TCGdex MCP | 第三方目录与价格 | Web 与 Agent 出站调用 |
| DashScope | Chat / Vision（Agent）；Embedding（RAG） | SaaS |
| Resend | 事务邮件 | 仅 WebApp |

同步 task 仍遵守 ≤20s 就绪与「显式一次重试」。若估价常超时，在 **Agent 服务内** 引入异步队列（Web 轮询 `valuation_status`），**不**把 Agent 重新嵌回 Next。

---

## 4. 分层职责

### 4.1 Web 应用（Service 1 · Presentation + BFF）

实现细节见 **[`specs/app/app-design.md`](./app/app-design.md)**（MCP vs Agent 数据源、L0≤10s 首响、i18n）。

- App Router 页面：官方全集、系列总览、我的卡册、想要的卡、用户管理、登录回流
- 页头工具区：已登录为问候 + 头像（首字黄底徽章或无底照片圆裁）+ 登出；未登录为访客标签 + 登录链；右侧均为 **横向语言三钮**（始终展示 中/日/EN；见 APP-I18N-001 / ui-guideline）
- 官方全集第一视区：大号 Pokémon 字标 + 产品名，**无**口语 tagline；其下为搜索行与筛选芯片
- 控件视觉 token（实现时映射到 Tailwind / CSS 变量）：`--control-border`（navy 2px）、`--radius-control`（pill）、`--shadow-control` / `--shadow-card`；按钮、芯片、搜索、表单与语言开关共用（见 ui-guideline §2.3）
- 三套详情表面（需求强制分离）：
  - **官方卡片**（`05`）：纵向居中 `card-panel`（约 488px）；左官方图 · 右描述+卡片信息 · 底三按钮（已有/有过/想要）；无上传、无品相编辑
  - **我的卡片**（`10`）/ **加入已有 · 品相编辑**（`06`）：共用 `card-panel--edit`（约 500px）；上信息行（图+上传链接 / 描述+信息）· 分隔 · 下估值+品相列表；我的卡片底栏浅云脚条：保存 / 不再拥有 / 移除 / 取消
  - **有过的卡片**（`16`）：与 **10** 共用 `card-panel--edit` 壳；下方为**不再拥有的原因**（横向 `sold` / `lost` / `other` + 说明）；无品相、无 AI 估值；**加入有过**（`05` 点「有过」· `?mode=create`）、**查看**（`09` 点卡）、**不再拥有**（`10` 点按钮）均为同一页面
- React Query：服务端状态与分段加载；Zustand：轻量 UI 状态（弹层、回流 URL）
- 全部用户可见文案走 i18n（`zh-CN` 默认 / `ja` / `en`）
- 卡片内容：按**印刷语言**查 TCGdex `en` / `zh-tw` / `ja`（或 `all` 合并）；英文印刷 + UI `zh-CN`/`ja` 时再 Agent 翻译（见需求「界面语言 vs 卡片内容语言」）

### 4.2 WebApp BFF 模块（仅 Service 1）

| 模块 | 职责 |
| --- | --- |
| Auth | 注册、登录、会话、密码重置（Resend）；回流 URL 与搜索条件恢复 |
| Catalog | 分段列表、筛选、系列总览、官方卡片；**直调** TCGdex MCP；价格默认 USD |
| Search | 文字搜索直调 MCP（`printLang`→`en`/`zh-tw`/`ja`/`all`）；以图搜卡 → **HTTP 调 Agent** `image_search` → AI 识别条 + 回填文字搜（Agent 候选仍用于 smoke） |
| Collection | 副本 CRUD、状态机；收到 Agent 估价结果后写 `valuations` |
| Agent Client | 服务间调用 poketrade-agent（超时、凭证、错误映射）；**不**内嵌 harness |
| RAG Client | 浏览印刷版时 **异步** 调 poke-rag prefetch；失败不影响详情 200 |
| MCP Client | 仅服务 Catalog / 文字 Search |

Agent harness 与 RAG Retriever **不在**本进程内实现。

### 4.3 第三方 MCP（TCGdex）

- **提供：** 卡牌目录、系列、图片 URL、市场价格（TCGPlayer USD / Cardmarket EUR）、短期趋势字段
- **不提供：** 用户品相枚举（产品侧使用 TCGPlayer 五档稳定码）
- **调用方：** WebApp Catalog/文字 Search；**Agent 服务** C2（独立出站）
- **失败：** 向上抛错；UI 占位 + 不拖垮已缓存/已存收藏数据

### 4.4 Agent 服务：`poketrade-agent`（Service 2）

实现细节见 **[`specs/agent/agent-design.md`](./agent/agent-design.md)**。

**部署：** 独立进程；对外（仅内网）暴露 Task HTTP API。  
**类型：** 请求内工具增强型 LLM 短循环；WebApp 传入 task goal；模型决定工具顺序。  
**出站：** DashScope、TCGdex MCP、**poke-rag** HTTP（C3）。**无** App DB 凭证。

#### 能力目录（编号非优先级）

| ID | 能力 | 依赖 | 输入 → 输出 |
| --- | --- | --- | --- |
| **C1** | 读卡 | LLM 多模态 | 照片 → 结构化线索 |
| **C2** | 目录定位 | TCGdex MCP | 线索/id → 候选与 USD |
| **C3** | 知识检索 | **RAG 服务** HTTP | 语境 → top-k 片段 |
| **C4** | 品相识别 | LLM 多模态 | 照片 → 建议 `condition_code` |
| **C5** | 副本估价 | LLM + C2 + C3 | 用户最终品相等 → 估值 USD |
| **C6** | 翻译 | LLM | 字段 map → 译文 |
| **C7** | 缺挂牌市价估算 | LLM + C2 + C3 | 无 TCGdex USD 挂牌 → AI 参考市价（M11） |

#### App 调用矩阵（经 WebApp → Agent HTTP）

| App 功能 | task | 涉及能力 |
| --- | --- | --- |
| 以图搜卡 | `image_search` | C1、C2 |
| 加入已有 · 建议品相 | `suggest_condition` | C4（可选 C3） |
| 加入已有 · 估价 | `valuate` | C2、C3、C5 |
| 目录/详情 · AI 市价补全（M11） | `estimate_listing` | C2、C3、C7 |
| 官方卡片正文翻译 | `translate` | C6 |

```mermaid
sequenceDiagram
  participant UI
  participant Web as mypoke-web
  participant Agent as poketrade-agent
  participant RAG as poke-rag
  participant MCP as TCGdex_MCP
  participant DB as App_PostgreSQL

  UI->>Web: user action
  Web->>Agent: POST /v1/tasks/{task} + service auth
  loop short tool loop
    Agent->>MCP: C2 as needed
    Agent->>RAG: C3 retrieve as needed
    Agent->>Agent: LLM / VL
  end
  Agent-->>Web: structured result or error
  opt valuate
    Web->>DB: save valuation or null + error
  end
  Web-->>UI: i18n keys / payload
```

**约束：** 见 agent-design；提示词独立 Git；禁止静默成功；C5 不覆盖用户品相；估值失败仍可保存副本；C7 不得在已有 TCGdex 挂牌时覆盖市价，且必须 `price_source=ai`。

### 4.5 RAG 服务：`poke-rag`（Service 3）

实现细节见 **[`specs/rag/rag-design.md`](./rag/rag-design.md)**。

**部署：** 独立进程；API：`retrieve`、`prefetch`；旁路 job：`build-index`。  
**调用方：** Agent（同步 C3）、WebApp（异步 prefetch）。  
**数据：** 自有向量库（pgvector）；与 App 用户库逻辑分离。  
**知识层：** 采用 **Corpus** 框架——仓库 `knowledge/corpus/{topic}` 为 Git 真相源（topics：condition / valuation / variant / auth）；离线 ingest → embedding → 索引；非实时爬全网。

| 层级 | 选择 |
| --- | --- |
| 语料 | **Corpus**：版本化 Markdown（`knowledge/corpus/`） |
| Embedding | DashScope / qwen（RAG 服务持有 embedding 密钥） |
| 索引 | PostgreSQL + pgvector（RAG 库） |
| 更新 | PR 语料 → build-index；非实时爬全网 |

Agent 结果须区分：**MCP 市价** / **RAG 摘录** / **LLM 推断**。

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

以图搜卡：上传 → WebApp 暂存/缩略图 → **HTTP** Agent `image_search`（C1、C2）→ 候选列表 → 用户消歧。

### 5.2 登录回流

```text
受保护动作 → 302/客户端跳转登录?next=<returnUrl>
登录成功 → 恢复 returnUrl（含搜索 query、**筛选参数**、印刷版 id）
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
  id, email, password_hash, display_name
  avatar_url          -- stable serve path `/api/auth/avatar/{id}` when blob present; else null
  avatar_data         -- bytea; processed WebP bytes (ADR-009); null if no photo
  avatar_content_type -- e.g. image/webp when avatar_data set
  experience_level, preferred_locale, ...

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
| 目录 | `GET /api/catalog/cards?cursor=&set=&rarity=&printLang=` | 公开 |
| 搜索 | `GET /api/search?q=&set=&rarity=&printLang=` · `POST /api/search/image` | 公开 |
| 印刷版 | `GET /api/cards/:id`（英文裸 id，或 `zh-tw.{id}` / `ja.{id}`） | 公开 |
| 角标 | `GET /api/me/badges?ids=` | 登录（未登录返回空） |
| 副本 | `POST/PATCH/DELETE /api/me/copies...` | 登录 |
| 估值 | `POST /api/me/copies/:id/valuate` | 登录 |
| 账户 | register / login / logout / reset | 混合 |

错误响应：稳定 `code` + i18n `messageKey`；不向客户端泄露上游堆栈或 API Key。

**筛选 query（目录 / 搜索 / 收藏列表）：**

| 参数 | 含义 | 省略时 |
| --- | --- | --- |
| `set` | 系列 ID 或代码 | 不限系列 |
| `rarity` | TCGdex 稀有度码 | 不限稀有度 |
| `printLang` | 印刷语言（`en` · `zh-tw` · `ja` · `all`） | 默认 `en`；`all` = en+zh-tw+ja 合并 |

筛选与 **排序**（如搜索 `sort=name_asc`）独立。`printLang` 与 UI locale 无关。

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
Untrusted: Browser, uploaded images, returnUrl, MCP/LLM/RAG outputs
Trusted:   WebApp session, service-to-service credentials, server env secrets
```

- 密钥分服务持有：WebApp（会话/App DB/Resend/调下游凭证）；Agent（LLM、其 MCP、调 RAG 凭证）；RAG（Embedding、RAG DB）
- 禁止 `NEXT_PUBLIC_*` 暴露任何机密；浏览器不可达 Agent/RAG 端口
- 上传图：WebApp 校验后，按需将可访问的 `image_ref` 交给 Agent（见 tech-spec 缩图）
- MCP/LLM/RAG 输出不可信：WebApp / Agent 侧 Zod 校验后再落库或展示
- 多租户：`user_id` 仅在 WebApp 强制；Agent/RAG 不接收跨用户业务行
- AI 文案强制非官方免责

---

## 10. 可观测性与演进

### 基线

- 每服务结构化日志：`request_id` / `trace_id` 跨 Web→Agent→RAG 传递
- 指标：估值成功率、各服务 P95、MCP/LLM/RAG 失败率

### 下一阶段（有证据再上）

| 触发 | 演进 |
| --- | --- |
| 估价常 >20s | **Agent 服务内**异步队列 + Web 轮询 `valuation_status` |
| RAG QPS / 语料上升 | RAG 服务内检索与建索引算力分离；仍保持独立服务 |
| 多工具 | Agent 内工具注册表；避免过早上完整 Model Registry |
| 提示词 A/B | 提示词版本号 + `model_meta` |

---

## 11. 仓库 / 进程布局（实现时）

```text
apps/
  web/                  # Service 1 · Next.js UI + BFF
  agent/                # Service 2 · poketrade-agent HTTP + harness + prompts/
  rag/                  # Service 3 · poke-rag API + build-index
knowledge/corpus/       # RAG 语料（由 rag 服务 ingest）
specs/                  # requirement / architecture / agent / rag / test-strategy
```

本地：`make up` 应启动 **web + agent + rag**（+ Postgres）。单跑 Web 时 Agent/RAG 调用须明确失败降级，不得静默当成「已内嵌」。  
**MVP 功能闭环验收**须三服务均为真实实现（真实 LLM / TCGdex / embedding），见 [`mvp-plan.md`](./mvp-plan.md) §0。

---

## 12. 架构决策摘要

| 决策 | 选择 | 理由 |
| --- | --- | --- |
| 服务切分 | **WebApp · Agent · RAG 三独立服务** | ADR-006；隔离时延、密钥与扩缩 |
| Web 形态 | Next.js UI + BFF | 密钥不出浏览器；产品 API 汇聚 |
| 目录数据 | 第三方 TCGdex MCP | 不自建图鉴库 |
| 用户数据 | App PostgreSQL（Web 独写） | tech-spec；与向量库分离 |
| AI | 独立 Agent + DashScope | 可审计提示词；可单独扩缩 |
| 知识 | 独立 RAG + **Corpus**（`knowledge/corpus/`） | 可控、可验收；Git 真相源 |
| 推理模式 | Agent 内同步短循环（可演进异步） | 超时策略已定义 |
| 价格 | 默认 USD | 与 TCGPlayer 锚点一致 |

---

## 13. 相关文档

- **对外架构说明页（产品）：** `/[locale]/readme`（仅 zh-CN / en；入口：顶栏产品名新标签打开）— 文案与布局见 [`ui-guideline.md`](./ui-guideline.md) §3.0.3 · [`knowledge/ui/header-brand-readme.md`](./knowledge/ui/header-brand-readme.md) · 原型 `22-readme.html`
- [`adr/ADR-006-three-independent-services.md`](./adr/ADR-006-three-independent-services.md) — 三服务决策
- [`adr/ADR-007-print-language-pools.md`](./adr/ADR-007-print-language-pools.md) — 印刷语言卡池 vs UI locale
- [`mvp-plan.md`](./mvp-plan.md) — MVP 实现规划（M01–M11）
- [`app/app-design.md`](./app/app-design.md) — WebApp 技术设计
- [`agent/agent-design.md`](./agent/agent-design.md) · [`rag/rag-design.md`](./rag/rag-design.md)
- [`test-strategy.md`](./test-strategy.md) — 分服务测试
- [`requirement.md`](./requirement.md) — 业务需求与状态机
- [`tech-spec.md`](./tech-spec.md) — 栈、密钥、时延、地区限制
- [`keys.cn.example.md`](./keys.cn.example.md) — 环境变量模板
