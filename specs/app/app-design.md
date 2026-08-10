# MyPoke.trade — WebApp 技术设计

**状态：** 2026-08-10  
**服务：** `mypoke-web`（Service 1）  
**依据：** [`architecture.md`](../architecture.md) · [`tech-spec.md`](../tech-spec.md) · [`ADR-006`](../adr/ADR-006-three-independent-services.md) · [`mvp-plan.md`](../mvp-plan.md)  
**协作设计：** [`agent/agent-design.md`](../agent/agent-design.md) · [`rag/rag-design.md`](../rag/rag-design.md)  
**验收：** [`app-ac.md`](./app-ac.md) · [`story-mapping.md`](../story-mapping.md) WebApp 部分

本文只描述 **WebApp（UI + BFF）**：目录/收藏产品面、会话、以及作为 Agent/RAG 的调用方。不实现 Agent harness 或 RAG 检索。

---

## 1. 目标与非目标

### 1.1 目标

| 目标 | 含义 |
| --- | --- |
| 产品面完整 | 目录、搜索、官方卡片、收藏状态机、登录回流 |
| 密钥不出浏览器 | 浏览器只打 Web；MCP / Agent / RAG / DB 仅服务端 |
| 快路径可预期 | **单次页面刷新：关键路径 ≤10s 内返回可用首响**（见 §5） |
| AI 不挡浏览 | Agent / RAG 走增强路径；失败可降级 |
| i18n 一次做对 | UI 壳三语 + 卡片正文分层；禁止后期硬编码返工（见 §6） |

### 1.2 非目标

- 内嵌 LLM 循环、Embedding、向量检索（分属 Agent / RAG）
- 自建图鉴主库（主数据源为 TCGdex）
- 交易 / 支付
- 浏览器直连 TCGdex MCP / Agent / RAG

---

## 2. 逻辑结构

```text
Browser (App Router UI)
        │  only HTTPS to Web
        ▼
┌──────────────── mypoke-web ────────────────┐
│  Presentation     BFF Route Handlers         │
│  React Query      Auth · Catalog · Search    │
│  Zustand UI       Collection · AgentClient   │
│  i18n (next-intl) RagClient · McpClient      │
│                       │                      │
│              App PostgreSQL (users/copies)   │
└───────┬───────────────┬──────────────┬───────┘
        │               │              │
   TCGdex MCP      poketrade-agent   poke-rag
   (catalog/text)   (tasks HTTP)     (prefetch only)
```

| 层 | 职责 |
| --- | --- |
| **UI** | 页面与弹层；按组件加载态；i18n 渲染；React Query 分段加载 |
| **BFF** | 鉴权、分页、筛选、DTO、`message_key` 错误；编排出站 |
| **MCP Client** | 仅 Catalog / 文字 Search / 官方卡片结构化事实 |
| **Agent Client** | `image_search` · `suggest_condition` · `valuate` · `estimate_listing`（M11） · `translate` |
| **RAG Client** | 打开官方卡片时 **异步** `prefetch`；永不阻塞详情 200 |

建议目录（monorepo `apps/web` 或仓库根 Next 应用，与 ADR-006 对齐即可）：

```text
app/[locale]/…          # 路由与页面（locale 段必选）
components/…            # UI；无硬编码用户文案
messages/{zh-CN,ja,en}.json
lib/i18n/…              # 配置、negotiation、格式化
lib/mcp/tcgdex/…        # TCGdex MCP 客户端 + 缓存
lib/agent/client.ts     # Agent HTTP
lib/rag/client.ts       # RAG prefetch
lib/db/…                # Drizzle + App PostgreSQL
server/modules/         # Auth · Catalog · Search · Collection
```

---

## 3. 卡片信息获取源（TCGdex MCP vs Agent）

**原则一句话：**  
结构化、可缓存、决定「页面能不能先出来」的数据 → **Web BFF 直调 TCGdex MCP**。  
需要视觉理解、推理、翻译或知识增智的数据 → **经 Web BFF HTTP 调 poketrade-agent**（Agent 内部再调 MCP / RAG）。

浏览器 **永不** 直连 MCP。

### 3.1 决策矩阵

| 信息 / 能力 | 获取路径 | 原因 |
| --- | --- | --- |
| 官方全集 / 搜索网格（图 + 四行：印刷名、系列行、卡号行、USD；桌面 4 列） | **TCGdex MCP**（Web） | 按 `printLang` 查 `en` / `zh-tw` / `ja` / 合并；列表时延敏感；可缓存分页；稀有度仅筛选芯片；**无真实 art 不进网格**（API `image` 或合成 CDN HEAD 2xx，ADR-022） |
| 文字搜索（名 / 系列代码 / 卡号）+ 筛选 | **TCGdex MCP**（Web） | 同上；繁中/日语池物种名直查或经别名；`en` 池经物种别名；无 LLM |
| 系列总览与系列内网格 | **TCGdex MCP**（Web） | 结构化目录；系列列表可随印刷池 |
| 官方卡片：官方图 URL、印刷语言、卡号、系列、稀有度、价格摘要与来源时间、图鉴字段；点击图 → 大图预览（客户端） | **TCGdex MCP**（Web） | 详情按卡引用：裸 id → `/en`；`zh-tw.{id}` → `/zh-tw`；`ja.{id}` → `/ja`；大图为 UI 层 |
| 加入已有 / 我的卡片：左侧缩略图 → 共用 `ImageLightbox`（客户端） | **无出站** | 展示中的图源：有 `customImageUrl` 用自定义上传图，否则用官方 `imageUrl`；无图不可点；Escape 优先关大图 |
| 登录用户角标（已有 / 有过 / 想要） | **App DB**（Web） | 用户态；可与 MCP 页并行；瓦片底栏三槽标签（ADR 无；UI §4.2） |
| 已有 / 有过 / 想要列表与副本字段 | **App DB**（Web）；列表上的官方图/价可再补 MCP 或存快照 | 收藏权威在 DB |
| 以图搜卡识别条 | **Agent** `image_search`（C1+C2） | VL 线索+译文回填文字搜；候选供 smoke；原型 `18` |
| 官方卡片 UI locale 为 `zh-CN`/`ja` 时的图鉴译文 | **Agent** `translate`（C6） | LLM；**不得**挡英文首屏 |
| 自定义图上传后的品相建议 | **Agent** `suggest_condition`（C4） | VL；可手选降级 |
| 副本参考估值 | **Agent** `valuate`（C2+C5，C3 可空） | 推理；可无估值保存；**非**目录挂牌 |
| 缺挂牌 AI 参考市价（M11） | **Agent** `estimate_listing`（C2+C7+C3） | 仅 TCGdex 无 USD 挂牌；UI 标 AI；异步 |
| 打开官方卡片时知识预热 | **RAG** `prefetch`（Web 异步） | 不返回给用户正文；不阻塞详情 |
| 估价/市价估算用知识片段 | **Agent → RAG** `retrieve`（C3） | Web 不直调 retrieve 做估价 |

### 3.2 禁止的路径

| 反模式 | 替代 |
| --- | --- |
| 为「统一入口」把全集/文字搜也走 Agent | 列表走 MCP；Agent 只做 AI task |
| 用 TCGdex `{lang}` 卡池当 UI 本地化 | UI 用 i18n；英文印刷用 `en` + Agent `translate`；繁中/日语**印刷**才用 `zh-tw`/`ja` 池（非换皮） |
| 用 RAG 充当牌价或印刷版主数据 | 价与印刷版只信 MCP / 已存快照 |
| 详情 SSR `await translate` 再吐 HTML | 先出英文事实；译文客户端/流式补全 |
| 浏览器持有 MCP / Agent / RAG 凭证 | 仅 BFF 服务端环境变量 |

### 3.3 官方卡片双阶段加载（规范路径）

```text
Phase A（关键路径，刷新必达）
  GET /api/cards/:id
    id 裸值     → TCGdex /en/cards/{id}
    id=zh-tw.x  → TCGdex /zh-tw/cards/{x}
    id=ja.x     → TCGdex /ja/cards/{x}
  → 官方图 · USD · 印刷池原文名/描述/信息 · printLanguage · updated_at
  → 可选并行：用户角标 / 已有副本摘要（DB）
  → HTTP 200；UI 可交互

Phase B（增强路径，不挡 A；主要针对英文印刷）
  printLanguage=en 且 locale ∈ {zh-CN, ja} → Agent translate(fields, locale)
  → API 返回纯译文 fields（name/description/setName…）
  → UI 展示层拼卡名：`{Phase A 印刷原名}/{fields.name}`（半角 `/`，无空格）
  → 描述等其它字段直接用译文；失败保留印刷原文 + message_key
  fire-and-forget → RAG prefetch(card_id)
  （zh-tw / ja 印刷：Phase A 已是印刷原文；不以 translate 覆盖印刷真相；标题不拼双语）
```

同一卡名拼装规则用于**四个详情入口**：官方卡片、我的卡片（已有）、有过的卡片、想要入口打开的详情（通常为官方卡片）。列表瓦片仍只显示印刷池原名（不跑 Phase B 拼名）。

### 3.4 BFF ↔ 出站调用形状（逻辑）

| BFF 能力 | 出站 |
| --- | --- |
| `GET /api/catalog` · `GET /api/search` · `GET /api/sets/...` · `GET /api/cards/:id` | TCGdex MCP |
| `POST /api/search/image` | Agent `image_search` |
| `POST /api/agent/suggest-condition` | Agent `suggest_condition` |
| `POST /api/agent/valuate` | Agent `valuate` |
| `POST /api/agent/estimate-listing` | Agent `estimate_listing`（**M11**；仅无挂牌） |
| `POST /api/agent/translate` | Agent `translate` |
| （内部）官方卡片成功后 | RAG `prefetch`（无等待） |

Agent / RAG 错误映射为稳定 `error_code` + `message_key` + `retryable`；**禁止**向 UI 暴露 `"Timeout"` 字面或上游堆栈。

---

## 4. BFF 模块职责

| 模块 | 职责 | 主数据源 |
| --- | --- | --- |
| **Auth** | 注册/登录/会话/密码重置（Resend）；`returnUrl` 白名单；可选头像 ingest | App DB |
| **Catalog** | 分段列表、筛选芯片、系列、官方卡片 Phase A | TCGdex MCP + 缓存 |
| **Search** | 文字搜 → MCP；以图搜 → Agent | MCP / Agent |
| **Collection** | 副本状态机、品相、自定义图、写 `valuations` | App DB；估价结果来自 Agent |
| **AgentClient** | 服务凭证、超时、截断、schema 校验、错误映射 | poketrade-agent |
| **RagClient** | 异步 prefetch；失败静默 | poke-rag |
| **I18n** | locale negotiation；message catalog；错误 key | 本地 messages |

状态机与数据模型见 [`architecture.md`](../architecture.md) §5–§6；本文不重复。

### 4.1 注册头像（Auth）

| 步骤 | 行为 |
| --- | --- |
| 校验 | 允许 `image/jpeg` · `image/png` · `image/webp` · `image/gif`；原始上传 ≤ **2 MiB** |
| 处理 | `sharp`：EXIF 旋转 → 正方形 **cover 192×192** → **WebP**（q=80, effort=4）；动图只取首帧 |
| 持久化 | `users.avatar_data`（`bytea`）+ `users.avatar_content_type`（`image/webp`）；`avatar_url` = `/api/auth/avatar/{userId}` |
| 读取 | `GET /api/auth/avatar/{userId}` 仅从 App DB 返回字节；无本地头像目录 |

见 [ADR-009](../adr/ADR-009-avatar-db-blob.md)。

---

## 5. 性能设计：刷新 ≤10s 首响

### 5.1 时延分层（与 tech-spec 对齐并收紧首响）

| 层级 | 预算 | 含义 |
| --- | --- | --- |
| **L0 首响（硬目标）** | **≤ 10s** | 单次页面刷新 / 导航后，用户获得 **可用响应**：壳 + 该页关键数据块至少一块可交互（非空白转圈到超时） |
| **L1 软提示** | ≈ 10s | 仍在等待的 **增强块**（翻译、估价、以图搜）展示「还需要更多时间」；请求继续；**估价进行中**：不定进度条 + 主保存禁用 |
| **L2 就绪** | ≤ 20s | 该增强组件最终成功或明确失败；出站 HTTP 超时约 25s |
| **禁止** | — | 另做一套 10s **硬掐断**导致 UI 仍显示进度却已失败；约 10s 静默降级却假装仍在实时生成 |

「10s 内获得响应」= **L0**，不是「所有 AI 在 10s 内完成」。

### 5.2 页面类型与关键路径

| 页面 / 动作 | L0 关键路径（必须 ≤10s） | 可延后（L1/L2） |
| --- | --- | --- |
| 官方全集 / 系列 / 文字搜索 | 首屏分段 MCP 页 + 筛选壳 | 角标（DB）、后续页 |
| 官方卡片 | Phase A：MCP `en` 详情 + 官方图 | Phase B：translate、RAG prefetch |
| 我的卡册 / 想要 / 有过 | App DB 首屏分段列表 | MCP 价刷新、估值字段补全 |
| 登录 / 注册 | Auth + 回流 | — |
| 以图搜卡 | 上传控件可交互即算 L0；结果属增强 | Agent `image_search` |
| 加入已有 | 品相编辑壳 + 手选保存 | suggest_condition、valuate |

### 5.3 优化手段（按收益）

**A. 路径拆分（最重要）**

- 刷新文档与 Server Component **不得** `await` Agent / RAG。
- AI 仅在用户动作或客户端 `useQuery` / 流式补丁中触发。
- 官方卡片：英文事实与译文分请求；`en` locale 跳过 translate。

**B. 并行与流式**

- 独立块并行（tech-spec）：例如详情 MCP ∥ 用户角标 DB。
- 列表分段（页/游标）；禁止一次拉全库。
- 块完成后即渲染；禁止「等最慢块齐了再画页」。

**C. TCGdex MCP 缓存（BFF）**

| 缓存键思路 | TTL 建议 | 说明 |
| --- | --- | --- |
| `card:en:{id}` | 5–15 min | 详情 Phase A；价可略短 |
| `catalog:{filters}:{cursor}` | 1–5 min | 首屏热门查询 |
| `search:{q}:{filters}:{cursor}` | 1–3 min | 短 TTL；写路径无关 |

进程内 LRU 或 Redis（有则用）；**stale-while-revalidate**：先返回缓存满足 L0，后台刷新。缓存未命中时直打 MCP（历史冒烟 ~0.6s，留足余量）。

**D. 出站与载荷**

- 复用单一 HTTP 客户端；连接复用。
- MCP 响应字段裁剪到 UI DTO（列表不要全文 effect）。
- 上传图：BFF 校验类型/大小，长边约 1024px 再送 Agent。
- Agent 客户端超时 ≈ 25s；UI 10s 软提示；用户显式重试最多一次。

**E. 前端**

- React Query：列表 `placeholderData` / 已存收藏先展示（APP-PERF-001）。
- 图片：官方图 CDN URL 直出；`loading=lazy` 非首屏。
- 路由：`[locale]` 段；避免整树无意义 remount 导致重复 MCP。

**F. RAG**

- prefetch fire-and-forget；失败静默；**不计入** L0。

### 5.4 刷新时序（官方卡片示例）

```mermaid
sequenceDiagram
  participant U as Browser
  participant W as mypoke-web
  participant M as TCGdex_MCP
  participant A as poketrade-agent
  participant R as poke-rag

  U->>W: GET /zh-CN/cards/base1-4 (refresh)
  par L0 critical
    W->>M: get_card(en)
    M-->>W: facts + USD + image
  and optional
    W->>W: DB badges if session
  end
  W-->>U: HTML/JSON shell + EN card (t < 10s)
  par L1/L2 enhance
    U->>W: POST translate
    W->>A: translate
    A-->>W: fields
    W-->>U: patch UI
  and
    W->>R: prefetch (async)
  end
```

### 5.5 验收口径（性能）

| 检查 | 通过条件 |
| --- | --- |
| 全集 / 文字搜 / 官方卡片（MCP 可用） | 刷新后 **≤10s** 出现可交互首屏数据 |
| 官方卡片 `zh-CN`/`ja` | ≤10s 见英文事实；译文可晚到；失败有 key 提示 |
| 估价 / 以图搜 | ≤10s 见进行中态；≈10s 软提示；≤20s 结果或错误 |
| MCP 故障 | L0 仍在预算内给出错误/占位，不白屏到 10s+ |

测量：Playwright / DevTools；CI 对 MCP fixture 路径断言首屏选择器出现时间。

---

## 6. i18n 设计（M1 起，避免返工）

### 6.1 分层模型（强制）

| 层 | 内容 | 实现 | 随谁变 |
| --- | --- | --- | --- |
| **L-UI** | 导航、按钮、空态、错误、a11y、筛选芯片模板 | `messages/*.json` + `t(key)` | UI locale |
| **L-Domain codes** | `condition_code`、`leave_reason_code`、印刷语言码 | DB/API **稳定英文码**；展示用 i18n map | UI locale 只影响标签 |
| **L-Card facts** | 卡名、描述、系列名等图鉴正文 | TCGdex **`en`** → 可选 Agent `translate` | UI locale；`en` 可直出 |
| **L-Print filter** | 「印刷语言 · 英文版 / 繁体中文版 / 日语版 / 全部」 | 筛选维度 ≠ UI locale；映射 `en`/`zh-tw`/`ja`/`all` | 用户筛选项 |

**禁止：** 组件内硬编码中/英/日文案；用换 TCGdex `{lang}` 卡池代替翻译；把 API 错误英文原文当唯一 UI 文案。

### 6.2 库与路由

| 选择 | 约定 |
| --- | --- |
| 库 | **`next-intl`**（App Router）；消息为 JSON catalogs |
| Locales | `zh-CN`（默认）、`ja`、`en` |
| 路由 | `app/[locale]/...`；默认重定向到 `zh-CN` |
| 架构说明 | 公开页 `app/[locale]/readme`；顶栏产品名 **新标签**打开；chrome 仅 **zh-CN / en**（`/ja/readme` → `zh-CN`）；文案 `readme.*`；见 ui-guideline §3.0.3 |
| 协商顺序 | 1) 用户账户/cookie 偏好 2) `Accept-Language` 3) `zh-CN` |
| 页头 | 横向「中 / 日 / EN」三钮始终可见（APP-I18N-001）；与头像视觉分离（readme 页除外：仅中/EN） |

切换 locale：更新 cookie（及已登录用户偏好）并导航到同路径其它 locale 段；**保留** query（筛选、搜索词、`card` id）。

### 6.3 消息目录约定

```text
messages/
  zh-CN.json
  ja.json
  en.json
```

Key 命名（稳定、描述性）：

```text
nav.catalog
nav.binder
auth.login
catalog.filter.set
catalog.filter.rarity
catalog.filter.printLang
card.action.own
card.action.want
error.agent.translate_failed
status.need_more_time
condition.nm
condition.lp
…
```

规则：

- 插值与复数走 ICU（next-intl）；**禁止**字符串拼接句子。
- 筛选芯片：`filter.chip` → `{维度}：{当前值}`（zh-CN / ja 全角冒号；en 用 `{dimension}: {value}` + CSS 冒号留白）。视觉方案 C：同行等宽标签 + 分隔「筛选条件」（见 [`ui-guideline.md`](../ui-guideline.md) §4.3.1）。
- 筛选选项：`GET /api/filters/meta?locale=` 返回系列显示名（`setListLangForUiLocale`）与稀有度 `{ id, labelKey }`；客户端用 `filter.rarity*` 本地化；筛选提交值仍为 TCGdex 英文 rarity / set id（[`ADR-011`](../adr/ADR-011-filter-option-display-i18n.md)）。
- 缺 key：开发/CI 失败；生产回退 key 名或 `en` 源文案（项目统一一种，测试覆盖）。
- 源文案以 `en.json` 或注释中的 English reference 为评审基准；三份 catalog 同步新增。

### 6.4 服务端与 API

- BFF 用户可见错误：**只返回** `message_key`（+ 可选 `message_params`），由客户端 `t()`。
- Agent/RAG 客户端把上游错误映射到 Web 的 key 表（如 `error.agent.mcp_failed`）。
- 日志可用英文；**不**把日志句当作 UI 文案。
- 邮件（Resend）：按用户 locale 选模板；模板同样 key 化或分 locale 文件。

### 6.5 卡片正文翻译（与 Agent 边界）

| UI locale | Web 行为 |
| --- | --- |
| `en` | 展示 MCP 印刷字段；跳过 Agent；标题 = 印刷原名 |
| `zh-CN` / `ja` + `printLanguage=en` | Phase A 先展示印刷原名；Phase B 调 `translate`（目标语言 = UI locale）；描述等用纯译文；**标题** = `{印刷原名}/{fields.name}`；失败保留印刷原名 + `error.agent.translate_failed` |
| `zh-CN` / `ja` + `printLanguage` ∈ {`zh-tw`,`ja`} | 不调 translate；标题 = 印刷池原名 |
| 切换 locale | 使翻译 query 失效并按新 locale 重请求；不改 `tcgdex_card_id`；复合标题随新译文更新 |

**拼名职责：** 仅 UI（如 `formatCardDisplayName(printName, translatedName)`）。BFF `POST /api/agent/translate` 与 Agent `fields.name` **不得**返回已拼好的 `原名/译文`。

缓存：`translate:{cardId}:{locale}:{fieldsHash}` 短 TTL（BFF），降低重复打开成本；**不**代替 MCP 事实缓存。

### 6.6 格式与 a11y

- 日期/时间/货币：`Intl` / next-intl formatters；价格默认 **USD** 与 locale 数字格式分离（币种不随 locale 改成 EUR）。
- `lang` on `<html>` 随 locale。
- 测试：断言 key / role / `data-testid`；locale catalog 单测保证三语 key 集合一致。

### 6.7 M1 落地清单（防返工）

- [ ] `[locale]` 路由与 middleware 协商
- [ ] 三份 messages 与 CI key-parity 检查
- [ ] 页头语言三钮
- [ ] 全部 UI 字符串走 `t()`（含空态/错误/烟花成功）
- [ ] 品相/有过原因：码存库、文案 i18n
- [ ] BFF 错误 `message_key` 契约
- [ ] 卡片正文分层（MCP en + 预留 translate 客户端钩子；M1 可暂只显示英文但 **钩子与类型已就绪**）

---

## 7. 安全与降级（Web 侧）

| 主题 | 约定 |
| --- | --- |
| 凭证 | 无 `NEXT_PUBLIC_` 暴露 DB / Agent / RAG / MCP 密钥 |
| `returnUrl` | 仅站内相对路径 |
| 上传 | 类型、大小、MIME 校验后再存/再送 Agent |
| MCP 失败 | 列表/详情占位；已存收藏仍可展示 |
| Agent 失败 | 可浏览、可手选品相、可无估值保存 |
| RAG prefetch 失败 | 静默；不影响 200 |
| CSRF | 会话 cookie 变更类请求按 Next 惯例防护 |

---

## 8. 与 MVP 批次

| 期 | Web 重点（见 mvp-plan） |
| --- | --- |
| **M01–M04** | 浏览、账户、已有、想要（真实 TCGdex/DB；L0 性能） |
| **M05–M06** | **真实** `translate`；**真实** `valuate` + RAG |
| **M07–M09** | 有过；**真实**以图搜；自定义图 + 建议品相 |
| **M10** | prefetch、估值合计、系列/重置/DQ·PERF |
| **M11** | `estimate_listing`：无挂牌 AI 市价 + AI 标注 |

---

## 9. 测试要点（Web）

见 [`test-strategy.md`](../test-strategy.md)。与本文强相关：

- Catalog/Search：MCP fixture；分段与筛选
- 官方卡片：Phase A 不依赖 Agent；translate 失败回退
- i18n：key parity；默认 `zh-CN`；切换不丢 query
- 性能：fixture 下 L0 选择器 ≤10s（E2E 预算可略放宽 CI 机器，但产品口径不变）
- 契约 CI：Agent/RAG HTTP stub 可；**MVP 闭环验收**须真实对端（mvp-plan §0）；密钥不进响应

---

## 10. 相关文档

| 文档 | 关系 |
| --- | --- |
| [`architecture.md`](../architecture.md) | 三服务总图；§4.1–4.2 与本文一致 |
| [`agent/agent-design.md`](../agent/agent-design.md) | task / C1–C6 |
| [`rag/rag-design.md`](../rag/rag-design.md) | prefetch |
| [`ui-guideline.md`](../ui-guideline.md) | 视觉与页头语言控件 |
| [`app-ac.md`](./app-ac.md) | 验收场景 |
| [`mvp-plan.md`](../mvp-plan.md) | 交付批次 |

---

## 11. 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-10 | 公开 `/readme`：三服务+Corpus；产品名新标签入口；README 仅 zh-CN/en；knowledge `header-brand-readme` |
| 2026-08-09 | APP-PRNT-003：详情卡名 UI 拼 `{印刷原名}/{译文}`；translate API 仍返回纯译文；四入口共用 |
| 2026-08-09 | translate：BFF 用 PokeAPI `enToZhHans`/`enToJa` 锚定物种名，避免 LLM 换种 |
| 2026-08-09 | M07 有过原因行：UI 与 `leave_reason_code` 对齐 ui-guideline §4.5.1（同排芯片+始终可见说明） |
| 2026-08-09 | 初版：MCP vs Agent 矩阵、L0≤10s 首响、i18n 分层与 next-intl |
