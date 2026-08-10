# MyPoke.trade — Story Mapping

依据 [`requirement.md`](./requirement.md) 分解。验收条件列指向 AC 文档：

- WebApp：[`app/app-ac.md`](./app/app-ac.md)
- Agent：[`agent/agent-ac.md`](./agent/agent-ac.md)
- RAG：[`rag/rag-ac.md`](./rag/rag-ac.md)

相关规格：[`architecture.md`](./architecture.md) · [`tech-spec.md`](./tech-spec.md) · **[`mvp-plan.md`](./mvp-plan.md)**（**M01–M11**，批次以该文档为准）· [`ADR-006`](./adr/ADR-006-three-independent-services.md)

### MVP 批次约定（闭环定义见 mvp-plan §0）

每期可演示闭环；**路径上用到的依赖必须真实**（TCGdex / DB / LLM / Agent / RAG 按该期演示），禁止 mock/stub 冒充。CI 绿 ≠ 闭环完成。

| 批次 | 闭环 | 一句话 | 状态 |
| --- | --- | --- | --- |
| **M01** | 浏览查卡 | 访客真实 TCGdex 目录/搜索/官方卡片 | **Done** |
| **M02** | 账户回流 | 注册登录与回流 | **Done** |
| **M03** | 已有收藏 | 手选品相 → 卡册 | **Done** |
| **M04** | 想要清单 | 想要加入与列表 | **Done** |
| **M05** | 卡片翻译 | **真实** Agent `translate` | **Done** |
| **M06** | 估价+RAG | **真实** valuate + RAG retrieve | **Done** |
| **M07** | 有过生命周期 | 有过状态机与角标 | **Done** |
| **M08** | 以图搜卡 | **真实** `image_search` | Done |
| **M09** | 建议品相 | 自定义图 + **真实** C4/C5 有图 + AGT-QUAL-001 | **Done** |
| **M10** | 增智与体验 | prefetch、估值合计、系列/重置/DQ·PERF | **Done** |
| **M11** | AI 市价 + 语料补全 | 无挂牌 → `estimate_listing`；COND-002；RAG-CORP-002 | Done |

† Ready = 实现与验收脚本已绿，待产品负责人确认闭环后改 Done。

细节与依赖图见 [`mvp-plan.md`](./mvp-plan.md)。

---

## 第一部分：Product Backlog（功能列表）

| 序号 | 组件 | 模块 | 功能编号 | 功能说明 | 验收条件 | MVP 批次 | 状态 |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 1 | WebApp | I18N | APP-I18N-001 | 全局 UI i18n；locale：zh-CN（默认）、ja、en；页头始终展示横向语言三钮（与黄圆头像区分） | [AC](./app/app-ac.md) | M01 | Done |
| 2 | WebApp | NAV | APP-NAV-001 | 主导航四菜单；品牌居左+导航居中；产品名新标签开 `/readme`（三服务+Corpus；仅 zh-CN/en）；有过为卡册 Tab；献词页脚 | [AC](./app/app-ac.md) | M01 | Done |
| 3 | WebApp | NAV | APP-NAV-002 | 未登录可浏览全集/搜索/系列/官方卡片 | [AC](./app/app-ac.md) | M01 | Done |
| 4 | WebApp | NAV | APP-NAV-003 | 未登录访问卡册/想要 → 登录；成功后回流并保持搜索条件 | [AC](./app/app-ac.md) | M02 | Done |
| 5 | WebApp | NAV | APP-NAV-004 | 未登录点已有/有过/想要 → 登录；成功后回到同一官方卡片 | [AC](./app/app-ac.md) | M02 | Done |
| 6 | WebApp | ACCT | APP-ACCT-001 | 用户注册（姓名、邮箱、可选头像→DB WebP blob、经验等级、密码） | [AC](./app/app-ac.md) | M02 | Done |
| 7 | WebApp | ACCT | APP-ACCT-002 | 邮箱密码登录与登出；页头问候与头像 | [AC](./app/app-ac.md) | M02 | Done |
| 8 | WebApp | ACCT | APP-ACCT-003 | 通过邮箱重置密码 | [AC](./app/app-ac.md) | M10 | Done |
| 9 | WebApp | CAT | APP-CAT-001 | 官方全集网格、筛选芯片（`printLang`=`en`/`zh-tw`/`ja`/`all`）、分段加载、官方图与 USD | [`app/app-ac.md`](./app/app-ac.md) | M01 | Done |
| 10 | WebApp | CAT | APP-CAT-002 | 登录用户瓦片底栏：已有 / 有过 / 想要（色圆+短标签，不显示 ×N） | [AC](./app/app-ac.md) | M07 | Done |
| 11 | WebApp | SRCH | APP-SRCH-001 | 文字搜索 + 筛选；空格/`+` 组合多条件；placeholder 按 locale 示例 | [AC](./app/app-ac.md) | M01 / M08 | Done |
| 12 | WebApp | SRCH | APP-SRCH-002 | 以图搜卡：识别中图鉴扫描；自动搜；再上传清空；× 清空全部条件 | [AC](./app/app-ac.md) · 原型 `18` · ADR-013…016 | M08 | Done |
| 13 | WebApp | SET | APP-SET-001 | 系列总览：系列内网格、稀有度/印刷语言筛选、分段加载 | [AC](./app/app-ac.md) | M10 | Done |
| 14 | WebApp | PRNT | APP-PRNT-001 | 官方卡片：官方图、描述+信息、价格摘要与来源时间、可关闭（无免责声明条） | [AC](./app/app-ac.md) | M01 | Done |
| 15 | WebApp | PRNT | APP-PRNT-002 | 官方卡片操作入口：已有 / 有过 / 想要（与我的卡片分离） | [AC](./app/app-ac.md) | M02 | Done |
| 15a | WebApp | PRNT | APP-PRNT-003 | 详情四入口：英文印刷 + Agent 译为当前 locale；卡名 UI 拼 `{印刷原名}/{译文}`；失败回退印刷原名 | [AC](./app/app-ac.md) | M05 | Done |
| 16 | WebApp | OWN | APP-OWN-001 | 点击已有：M03 手选品相+保存+烟花；自定义图在 M09 补齐 | [AC](./app/app-ac.md) | M03 | Done |
| 18 | WebApp | OWN | APP-OWN-003 | 已有流程估价：**真实** Agent C2+C5+C3；展示结果/失败占位 | [AC](./app/app-ac.md) | M06 | Done |
| 18a | WebApp | OWN | APP-OWN-004 | 上传照片后 Agent C4 建议品相（可改）；建议失败可手选 | [AC](./app/app-ac.md) | M09 | Done |
| 19 | WebApp | PREV | APP-PREV-001 | 点击有过 / 不再拥有：进入 `16`；保存成功→有过烟花反馈（返回卡片详情） | [AC](./app/app-ac.md) | M07 | Done |
| 20 | WebApp | WANT | APP-WANT-001 | 点击想要：创建想要副本；成功烟花（返回卡片详情 / 查看想要的卡）；已存在则提示；无自定义图 | [AC](./app/app-ac.md) | M04 | Done |
| 21 | WebApp | BIND | APP-BIND-001 | 我的卡册-已拥有：M03 列表+官方价；M10 改为估值合计 | [AC](./app/app-ac.md) | M03 | Done |
| 22 | WebApp | BIND | APP-BIND-002 | 我的卡片（已有）：同 06 布局；保存 · 不再拥有→`16` · 移除 · 取消（浅云脚条） | [AC](./app/app-ac.md) | M07 | Done |
| 22a | WebApp | PREV | APP-PREV-004 | 有过的卡片 `16`：同 10 壳；横向原因；05/09/10 三入口同一页 | [AC](./app/app-ac.md) | M07 | Done |
| 23 | WebApp | PREV | APP-PREV-002 | 我的卡册-有过 Tab：卡片网格、官方价合计、有过的卡片详情 | [AC](./app/app-ac.md) | M07 | Done |
| 24 | WebApp | PREV | APP-PREV-003 | 有过：重新拥有、再次想要、移除 | [AC](./app/app-ac.md) | M07 | Done |
| 25 | WebApp | WANT | APP-WANT-002 | 想要的卡列表：官方图、官方价总价值、分段加载 | [AC](./app/app-ac.md) | M04 | Done |
| 26 | WebApp | WANT | APP-WANT-003 | 不再想要；已经拥有后到手即从想要移除 | [AC](./app/app-ac.md) | M07 | Done |
| 27 | WebApp | COND | APP-COND-001 | 品相五档枚举 UI（稳定码存储；i18n 展示） | [AC](./app/app-ac.md) | M03 | Done |
| 28 | WebApp | VAL | APP-VAL-001 | 估值进行中：进度条 + 禁用保存；软提示（约 10s）；失败重试一次；可无估值保存 | [AC](./app/app-ac.md) | M06 | Done |
| 28a | WebApp | PRICE | APP-PRICE-001 | TCGdex 无 USD 挂牌时异步 AI 市价补全；UI 标明 AI 提供；失败保持占位 | [AC](./app/app-ac.md) | M11 | Done |
| 29 | WebApp | DQ | APP-DQ-001 | 价格/图鉴展示来源时间；缺数据占位；USD 默认；非官方免责文案；区分 tcgdex/ai 来源 | [AC](./app/app-ac.md) | M10 | Done |
| 30 | WebApp | PERF | APP-PERF-001 | 列表分段加载；价格刷新时先展示已存收藏；遵守时延目标展示 | [AC](./app/app-ac.md) | M10 | Done |
| 30a | Agent | VISION | AGT-VISION-001 | C1：LLM 从卡片照片读取可检索线索（名/号/系列等） | [AC](./agent/agent-ac.md) | M08 | Done |
| 31 | Agent | VAL | AGT-VAL-001 | C5：无自定义图 — 用户品相 + TCGdex + **真实 RAG** → 结构化估值 | [AC](./agent/agent-ac.md) | M06 | Done |
| 32 | Agent | VAL | AGT-VAL-002 | C5：有自定义图 — 用户最终品相 + 照片 + TCGdex + RAG → 估值 | [AC](./agent/agent-ac.md) | M09 | Done |
| 32a | Agent | COND | AGT-COND-001 | C4：分析自定义照片，映射五档品相枚举，返回建议稳定码供 UI 预填 | [AC](./agent/agent-ac.md) | M09 | Done |
| 32b | Agent | COND | AGT-COND-002 | C4 few-shot：生产加载 `selected-exemplars.json`；缺配置回退 `origin=grading`；闸门 `smoke:grading` | [AC](./agent/agent-ac.md) | M11 | Done |
| 33 | Agent | VAL | AGT-VAL-003 | 估值失败/超时：明确错误码；禁止静默成功；支持一次显式重试 | [AC](./agent/agent-ac.md) | M06 | Done |
| 34 | Agent | VAL | AGT-VAL-004 | 估值结果含免责：不得表述为官方/店铺/平台估值 | [AC](./agent/agent-ac.md) | M06 | Done |
| 34a | Agent | LIST | AGT-LIST-001 | C7：无 TCGdex USD 挂牌时 `estimate_listing` + 真实 RAG → AI 参考市价 | [AC](./agent/agent-ac.md) | M11 | Done |
| 34b | Agent | LIST | AGT-LIST-002 | C7：有挂牌则拒绝覆盖；结果必须 `price_source=ai` 与免责 | [AC](./agent/agent-ac.md) | M11 | Done |
| 35 | Agent | MCP | AGT-MCP-001 | C2：经 TCGdex MCP 定位印刷版 / 取图鉴与 USD 市价锚点 | [AC](./agent/agent-ac.md) | M06 | Done |
| 36 | Agent | RAG | AGT-RAG-001 | C3：调用 Poke-RAG 检索片段并纳入估价 / 市价估算语境 | [AC](./agent/agent-ac.md) | M06 | Done |
| 37 | Agent | PRMPT | AGT-PRMPT-001 | 智能体提示词独立文件并纳入版本控制 | [AC](./agent/agent-ac.md) | M05 | Done |
| 37a | Agent | TR | AGT-TR-001 | C6：卡片相关文本在 en / zh-CN / ja 间互译 | [AC](./agent/agent-ac.md) | M05 | Done |
| 37b | Agent | QUAL | AGT-QUAL-001 | **非功能**：以图样例离线训练作业（train-by-exemplars）— 标注/切分/A/B/写 `selected-exemplars.json`；生产仅加载固定集；闸门见 `smoke:m08`/`m09` | [AC](./agent/agent-ac.md) | M09 | Done |
| 38 | RAG | CORP | RAG-CORP-001 | 版本化知识语料（品相标准、估价注意、免责等）— M06 最小自写集 | [AC](./rag/rag-ac.md) | M06 | Done |
| 38a | RAG | CORP | RAG-CORP-002 | 按 rag-design §4 补全全部约定主题并重建索引（支撑 valuate + estimate_listing；不留语料债） | [AC](./rag/rag-ac.md) | M11 | Done |
| 39 | RAG | IDX | RAG-IDX-001 | 语料切块、嵌入与索引构建/更新流水线 | [AC](./rag/rag-ac.md) | M06 | Done |
| 40 | RAG | RET | RAG-RET-001 | 按查询检索 top-k 片段并返回可追溯 source_id | [AC](./rag/rag-ac.md) | M06 | Done |
| 41 | RAG | RET | RAG-RET-002 | 空检索/超时可降级不拖垮 Agent（真实服务上的降级，非 stub） | [AC](./rag/rag-ac.md) | M06 | Done |

**批次：** M01–M11 见 [`mvp-plan.md`](./mvp-plan.md)；`APP-BIND-001` 估值合计在 **M10** 升级；AI 市价、AGT-COND-002、RAG-CORP-002 在 **M11**。  
**能力对照：** [`knowledge/agent/capabilities.md`](./knowledge/agent/capabilities.md) · [`agent/agent-design.md`](./agent/agent-design.md)

---

## 第二部分：用户故事清单 — WebApp

### 模块 I18N（国际化）

#### APP-I18N-001 — 全局 i18n（中 / 日 / 英）

**As a** 收藏者（含不同语言偏好）  
**I want to** 在 `zh-CN`（默认）、`ja`、`en` 下看到完整本地化界面，并能在页头用始终可见的横向语言三钮切换  
**So that** 我能用习惯的语言管理收藏  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 NAV（导航与鉴权）

#### APP-NAV-001 — 主导航与落地页

**As a** 访客或收藏者  
**I want to** 打开应用即进入官方全集，并通过四菜单导航；从产品名打开架构说明  
**So that** 我能快速找到全集、卡册、想要与账户，并查看系统架构说明  

**Chrome（摘要）：** Logo + MyPoke.Trade 居左；四导航 pill 页面居中；产品名新标签打开 `/readme`（README 仅 zh-CN/en；Corpus；`/ja/readme`→zh-CN；**含**献词页脚）；产品名 hover 无视觉变化；舞台底献词 `For my son, Aidan`。  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-NAV-002 — 未登录可浏览目录

**As a** 未登录访客  
**I want to** 浏览全集、搜索、系列总览与官方卡片  
**So that** 我无需注册也能查卡与看价  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-NAV-003 — 卡册/想要登录回流

**As a** 未登录访客  
**I want to** 点击我的卡册或想要的卡时被引导登录，成功后回到原目标并保留搜索条件  
**So that** 我不会丢失正在查看的上下文  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-NAV-004 — 详情操作登录回流

**As a** 未登录访客  
**I want to** 在官方卡片点击已有/有过/想要时登录，成功后回到同一官方卡片  
**So that** 我能立刻继续添加收藏动作  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 ACCT（用户管理）

#### APP-ACCT-001 — 注册

**As a** 新用户  
**I want to** 用姓名、邮箱、密码（及可选头像、经验等级）注册  
**So that** 我能保存自己的卡册与想要清单  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-ACCT-002 — 登录与登出

**As a** 已注册用户  
**I want to** 登录后在页头看到问候与头像，并能登出  
**So that** 我清楚当前身份并可安全离开会话  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-ACCT-003 — 重置密码

**As a** 忘记密码或想修改密码的用户  
**I want to** 通过邮箱重置密码，并能从用户管理进入修改密码  
**So that** 我能重新访问或更新账户凭证  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 CAT（官方全集）

#### APP-CAT-001 — 全集浏览

**As a** 收藏者  
**I want to** 以分段加载的网格浏览全目录并按系列/稀有度/**印刷语言**（英文 / 繁体中文 / 日语 / 全部）筛选（芯片 `维度：当前值`），看到 USD 价与官方图  
**So that** 我能高效查找各市场印刷版  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
知识：[`knowledge/ui/print-language-pools.md`](./knowledge/ui/print-language-pools.md)

#### APP-CAT-002 — 收藏角标

**As a** 已登录收藏者  
**I want to** 在全集卡片上看到已有/有过/想要是否点亮  
**So that** 我无需进入卡册就知道某张卡与我的关系  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 SRCH（搜索）

#### APP-SRCH-001 — 文字搜索

**As a** 访客或收藏者  
**I want to** 按卡名、系列代码或卡号搜索（可用空格或 + 组合多条件），且能用与全集相同的三枚筛选芯片缩小结果（含印刷语言：英文 / 繁体中文 / 日语 / 全部）  
**So that** 我能用中文或日文名找到对应市场印刷，或用英文池别名找到英文印刷  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
知识：[`knowledge/ui/print-language-pools.md`](./knowledge/ui/print-language-pools.md)

#### APP-SRCH-002 — 以图搜卡

**As a** 访客或收藏者  
**I want to** 上传卡片照片，看到 AI 识别内容（含印刷语言），回填「卡名 卡号」并带上系列/稀有度/印刷语言筛选后**自动文字搜**；关闭识别条时清空全部搜索条件  
**So that** 我不记得编号时也能找到卡  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-VISION-001 · AGT-MCP-001  
决策：[`ADR-013`](./adr/ADR-013-image-recognize-auto-search-clear.md) · [`ADR-014`](./adr/ADR-014-image-recognize-reupload-clears-search.md)

---

### 模块 SET（系列总览）

#### APP-SET-001 — 系列卡列表

**As a** 收藏者  
**I want to** 打开某系列看到该系列卡牌网格并可按稀有度/印刷语言筛选、点开官方卡片  
**So that** 我能按系列收集或浏览  

验收条件：[`app/app-ac.md`](./app/app-ac.md)（系列页两枚芯片）

---

### 模块 PRNT（官方卡片 · 印刷版）

#### APP-PRNT-001 — 查看官方卡片

**As a** 收藏者  
**I want to** 查看官方图、描述与卡片信息、价格摘要及来源更新时间，并能关闭弹层  
**So that** 我能确认卡牌身份与市场背景  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-PRNT-002 — 官方卡片操作入口

**As a** 已登录收藏者  
**I want to** 从官方卡片发起已有、有过或想要（该表面始终用官方图）  
**So that** 目录浏览与个人副本管理不会混在同一详情里  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-PRNT-003 — 官方卡片 AI 翻译展示

**As a** 使用中文或日文界面的收藏者  
**I want to** 从官方全集 / 已有 / 有过 / 想要打开详情时看到基于 TCGdex 英文的自动译文，卡名同时保留印刷原名（`原名/译文`），并在失败时仍能读到印刷原文  
**So that** 我能用母语理解图鉴、对照实物印刷名，且不被假「官方本地化」误导  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-TR-001 · APP-I18N-001  
MVP：M05（闭环须真实 Agent 翻译，禁止 stub）  
**展示约定：** Agent/BFF 返回纯译文；复合卡名仅 UI 拼装。

---

### 模块 OWN（已有）

#### APP-OWN-001 — 加入已有

**Dismiss：** 关闭 / 取消 / Escape → 返回先前全集/搜索（保留筛选）；保存成功烟花主 CTA → 官方卡片（ADR-005），不得用 `history.back` 回到加入已有。

**As a** 已登录收藏者  
**I want to** 选择品相、可选上传自定义照片并保存为一条已有副本（加入已有·品相编辑弹层）  
**So that** 我的实体卡被单独记录  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-OWN-003 — 已有流程触发估值

**As a** 已登录收藏者  
**I want to** 在已有流程（加入已有与我的卡片改品相）中看到基于**我最终确认的品相**、TCGdex 与 Poke-RAG（及可选照片）的估价结果或失败占位  
**So that** 我知道这张副本的参考价值（非官方）  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-VAL-001 / AGT-VAL-002 · AGT-MCP-001 · AGT-RAG-001（M06 无图估价须真实 RAG；运行时失败可降级）  
MVP：M06 · **2026-08-10：** 编辑改品相亦自动 `valuate`；市价行另见 APP-OWN-001 / APP-PRICE-001

#### APP-OWN-004 — 上传后 AI 建议品相（可改）

**As a** 已登录收藏者  
**I want to** 上传自定义照片成功后看到说明提示，并获得 AI 预填的品相建议，且能改成我认为正确的档位  
**So that** 我能更快填品相，又不会被错误建议锁死  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-COND-001（能力 C4）  
MVP：**M09** · 状态：**Done**

---

### 模块 PREV（有过）

#### APP-PREV-001 — 标记有过（目录 / 不再拥有入口）

**As a** 已登录收藏者  
**I want to** 从官方卡片点「有过」，或在我的卡片点「不再拥有」，进入同一页面选择原因并保存，成功后看到「已加入有过的卡」并能返回刚才的卡片详情  
**So that** 我能记录曾拥有但已不在手的卡，且同一印刷版仅一条有过记录  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-PREV-004 — 有过的卡片详情（与加入同一页）

**As a** 已登录收藏者  
**I want to** 在布局同「我的卡片」的弹层中横向选择卖出/遗失/其他并填写说明，且从列表查看与从官方卡片加入使用同一页面  
**So that** 我不需要在不同界面间辨认有过记录  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-PREV-002 — 有过列表

**As a** 已登录收藏者  
**I want to** 在我的卡册「有过的卡」Tab 中浏览有过副本与官方价合计（非 AI 估值），并可按系列/稀有度/印刷语言筛选  
**So that** 我能回顾历史收藏价值  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-PREV-003 — 重新拥有 / 再次想要 / 移除

**As a** 已登录收藏者  
**I want to** 对有过副本重新拥有、再次加入想要或移除该记录  
**So that** 状态能随真实收藏变化更新  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 WANT（想要）

#### APP-WANT-001 — 加入想要

**As a** 已登录收藏者  
**I want to** 在官方卡片点「想要」把印刷版加入想要清单，成功后看到「已加入「想要的卡」」并能查看想要的卡或返回卡片详情（已存在则得到明确提示）  
**So that** 我能跟踪还想入手的卡  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-WANT-002 — 想要列表

**As a** 已登录收藏者  
**I want to** 查看想要清单与官方价合计（USD），并可按系列/稀有度/印刷语言筛选  
**So that** 我了解愿望单的市场量级  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-WANT-003 — 不再想要 / 已经拥有

**As a** 已登录收藏者  
**I want to** 移除想要，或走已有流程后自动从想要移除  
**So that** 愿望单与真实到手状态保持一致  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 BIND（我的卡册）

#### APP-BIND-001 — 已拥有列表与总价值

**As a** 已登录收藏者  
**I want to** 浏览已有副本网格、按系列/稀有度/印刷语言筛选，并看到总价值（M03：官方价合计或「暂无估值」；M10：副本估值合计）  
**So that** 我掌握当前收藏规模与参考价值  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-BIND-002 — 我的卡片（已有副本）

**As a** 已登录收藏者  
**I want to** 在我的卡片中查看/修改自定义图与品相并保存；「不再拥有」进入有过的卡片页选原因；或移除该副本  
**So that** 我能维护每张实体卡的真实状态  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 COND（品相）

#### APP-COND-001 — 品相选择

**As a** 已登录收藏者  
**I want to** 从五档品相（NM/LP/MP/HP/DMG）中选择并看到本地化标签  
**So that** 我的选择与常见市场品相语言一致  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 VAL（估值体验）

#### APP-VAL-001 — 估值等待与失败体验

**As a** 已登录收藏者  
**I want to** 估价进行中看到进度条且无法误点保存，较慢时看到「还需要更多时间」，失败时可重试一次，且仍能保存无估值副本  
**So that** 慢速或失败不会阻断我记录收藏，也不会在估算未完成时写入副本  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-VAL-003  
MVP：M06

---

### 模块 PRICE（印刷版市价）

#### APP-PRICE-001 — AI 市价补全（缺 TCGdex 挂牌）

**As a** 浏览目录的收藏者  
**I want to** 在 TCGdex 没有 USD 挂牌时仍看到标明 **AI 提供** 的参考市价（或明确占位）  
**So that** 我不会把空白当成「卡不值钱」，也不会把 AI 价当成 TCGPlayer 挂牌  

验收条件：[`app/app-ac.md`](./app/app-ac.md)
依赖：AGT-LIST-001 · AGT-LIST-002 · AGT-RAG-001
MVP：**M11** · 状态：**Done**

---

### 模块 DQ（数据质量展示）

#### APP-DQ-001 — 来源、占位与免责

**As a** 收藏者  
**I want to** 看到价格/图鉴更新时间、缺数占位、USD 默认展示，以及 AI 估值/AI 市价的非官方说明，并区分 `tcgdex` 与 `ai` 来源  
**So that** 我不会把参考价误当成官方或实时行情  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 PERF（性能体验）

#### APP-PERF-001 — 分段加载与先展示收藏

**As a** 收藏者  
**I want to** 大列表分段加载，且价格刷新时仍先看到已存收藏  
**So that** 应用保持可交互、不因上游变慢而空白  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

## 第三部分：用户故事清单 — Agent

能力 ID（C1–C6）见 [`requirement.md`](./requirement.md)「poketrade-agent」与 [`knowledge/agent/capabilities.md`](./knowledge/agent/capabilities.md)。

### 模块 VISION（读卡）

#### AGT-VISION-001 — 从照片读取卡片信息（C1）

**As a** poketrade-agent  
**I want to** 调用多模态 LLM 从上传的卡片照片中抽取可检索线索（卡名、编号、系列等）  
**So that** 后续能经 TCGdex MCP 定位印刷版（以图搜卡）  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
协作：AGT-MCP-001 · APP-SRCH-002

---

### 模块 VAL（估值智能体）

#### AGT-VAL-001 — 无图估值（C5）

**As a** 系统（代表收藏者发起的估值）  
**I want to** 在仅有用户品相、TCGdex 信息与 Poke-RAG 知识时产出结构化 USD 估值  
**So that** WebApp 能展示参考价值  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
协作：AGT-MCP-001 · AGT-RAG-001

#### AGT-VAL-002 — 有图估值（C5）

**As a** 系统  
**I want to** 结合自定义卡图、**用户最终品相**、TCGdex 与 Poke-RAG 做估值  
**So that** 有实物照片时估值更贴合该副本，且不覆盖用户已改的品相  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
MVP：**M09** · 状态：**Done**

#### AGT-COND-001 — 建议品相（C4）

**As a** 系统  
**I want to** 分析自定义卡图并映射到五档品相稳定码  
**So that** WebApp 能预填品相选择器供用户确认或修改  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
MVP：**M09** · 状态：**Done**

#### AGT-COND-002 — 品相 few-shot 生产加载

**As a** 系统  
**I want to** 在 `suggest_condition` 生产路径注入经 AGT-QUAL-001 选定的视觉样例（`selected-exemplars.json`），并在配置缺失时安全回退到 `origin=grading`  
**So that** 品相建议稳定性可验收、可回滚，且不依赖硬编码样例列表  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
依赖：AGT-COND-001 · AGT-QUAL-001 · ADR-019  
MVP：**M11** · 状态：**Done**

#### AGT-VAL-003 — 失败与超时策略

**As a** 系统  
**I want to** 在上游失败或超过就绪目标时返回可重试错误而非伪造成功  
**So that** WebApp 能诚实展示并允许用户再试一次  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)

#### AGT-VAL-004 — 非官方表述约束

**As a** 产品合规视角下的系统  
**I want to** 确保估值输出不声称 Pokémon Company / 店铺 / 平台官方估值  
**So that** 用户不被误导  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)

#### AGT-LIST-001 — 缺挂牌市价估算（C7）

**As a** 系统  
**I want to** 在 TCGdex 无 USD 挂牌时用真实 RAG + LLM 完成 `estimate_listing`  
**So that** 目录市价位可补全且可追溯  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
MVP：**M11** · 状态：**Done**

#### AGT-LIST-002 — AI 市价合规

**As a** 产品合规视角下的系统  
**I want to** 有挂牌时拒绝 AI 覆盖，且成功结果强制 `price_source=ai` 与免责  
**So that** AI 参考市价不会冒充 TCGPlayer 挂牌  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
MVP：**M11** · 状态：**Done**

#### AGT-TR-001 — 卡片内容互译（C6）

**As a** 系统  
**I want to** 将卡片相关文本（TCGdex 英文字段与 Poke-RAG 片段）在 `en` / `zh-CN` / `ja` 之间互译  
**So that** WebApp 能按 UI locale 展示图鉴与知识，且专有名词与数字不被误译  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)

---

### 模块 MCP（目录 / 市价工具）

#### AGT-MCP-001 — TCGdex 目录定位与价格锚点（C2）

**As a** poketrade-agent  
**I want to** 经 TCGdex MCP 按读卡线索匹配印刷版候选，并/或取得目标印刷版的图鉴字段、USD 市场快照与更新时间  
**So that** 以图搜卡能落到官方全集条目，估价有可追溯的市场基准  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
协作：AGT-VISION-001（搜卡）· AGT-VAL-001/002（估价）

---

### 模块 RAG（知识调用）

#### AGT-RAG-001 — 检索并注入知识（C3）

**As a** poketrade-agent  
**I want to** 从 Poke-RAG 取回与该卡相关的知识片段再推理  
**So that** 估价（及品相语境）有专业知识支撑  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
依赖：RAG-RET-001

---

### 模块 PRMPT（提示词）

#### AGT-PRMPT-001 — 版本化提示词

**As a** 维护者  
**I want to** 将 Agent 提示词存放在独立、纳入版本控制的文件中（含读卡 / 品相 / 估价 / 翻译）  
**So that** 提示变更可审查、可回滚  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)

---

### 模块 QUAL（质量 / 非功能）

#### AGT-QUAL-001 — 以图样例离线训练与质量闸门（train-by-exemplars）

**类型：** 非功能需求（Agent VL 准确率运维；**无**用户可见 UI）

**As a** Agent 维护者  
**I want to** 通过离线背景作业，用 `test-cards/exemplars/` 真图池标注金标、分层切分、对候选 few-shot 样例集做 A/B，并只在闸门通过时写出版本化 `selected-exemplars.json`  
**So that** 生产推理可注入经测量的固定样例集以校准 C1/C4，而不在用户请求路径上训练、不暴露训练 UI、也不用过拟合的评测冒充泛化  

**约束：**
- 作业离线（`npm run label:clue-gold` · `split:exemplars` · `train:exemplars`）；生产仅读配置
- `image_search` 闸门：14 `origin=card-search`（`smoke:m08`）；`suggest_condition` 闸门：50 held-out 10/档（`smoke:m09`）
- 仅允许改样例选择（及可选 prompt/rubric）；禁止按卡硬编码、禁止写模型权重
- 配置缺失 → 无示例基线降级；TCGrader 资产不进生产用户包

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)  
计划：[`agent/train-by-exemplars.md`](./agent/train-by-exemplars.md)  
决策：ADR-019 · ADR-023 · ADR-025  
协作：AGT-VISION-001 · AGT-COND-001 · AGT-COND-002（运行时注入）  
MVP：**M09** · 状态：**Done**（2026-08-10 产品确认完工）  
Runbook：[`knowledge/ops/train-exemplars.md`](./knowledge/ops/train-exemplars.md)

---

## 第四部分：用户故事清单 — RAG

### 模块 CORP（语料）

#### RAG-CORP-001 — 版本化知识库内容

**As a** 知识维护者  
**I want to** 以版本控制方式维护 Pokémon 卡品相/估价等相关知识，且不依赖实时全网爬取  
**So that** 检索内容可控、可验收  

验收条件：[`rag/rag-ac.md`](./rag/rag-ac.md)

#### RAG-CORP-002 — 语料主题补全（M11）

**As a** 知识维护者  
**I want to** 按 [`rag-design.md`](./rag/rag-design.md) §4.1–4.4 将全部约定 `source_id` 落盘到 `knowledge/corpus/` 并完成索引重建  
**So that** `valuate` / `estimate_listing` 检索覆盖品相、市价语义、变体/稀有度、真伪主题，不留语料产品债  

验收条件：[`rag/rag-ac.md`](./rag/rag-ac.md)  
MVP：**M11** · 状态：**Done**  
协作：RAG-IDX-001 · RAG-RET-001 · AGT-LIST-001

---

### 模块 IDX（索引）

#### RAG-IDX-001 — 嵌入与索引构建

**As a** 知识维护者  
**I want to** 在语料更新后重建或增量更新向量索引  
**So that** Agent 能检索到最新纳入的材料  

验收条件：[`rag/rag-ac.md`](./rag/rag-ac.md)

---

### 模块 RET（检索）

#### RAG-RET-001 — Top-k 检索

**As a** poketrade-agent（调用方）  
**I want to** 获得带 source_id 的 top-k 知识片段  
**So that** 推理可追溯到知识来源  

验收条件：[`rag/rag-ac.md`](./rag/rag-ac.md)

#### RAG-RET-002 — 空结果与范围限制

**As a** 系统  
**I want to** 在无命中或索引不可用时安全降级，且从不检索未纳入语料  
**So that** RAG 故障不会拖垮整次估值编排  

验收条件：[`rag/rag-ac.md`](./rag/rag-ac.md)

---

## 模块缩写对照

| 缩写 | 含义 |
| --- | --- |
| I18N | 国际化（UI 壳） |
| TR | Agent 翻译 |
| NAV | 导航与鉴权回流 |
| ACCT | 用户账户 |
| CAT | 官方全集 |
| SRCH | 搜索（含以图搜卡） |
| SET | 系列总览 |
| PRNT | 官方卡片（印刷版详情） |
| OWN | 已有副本 |
| PREV | 有过副本 |
| WANT | 想要 |
| BIND | 我的卡册（已拥有列表/详情） |
| COND | 品相枚举 |
| VAL | 估值（Web 体验或 Agent 能力） |
| DQ | 数据质量展示 |
| PERF | 性能体验 |
| MCP | 第三方目录/价格工具（Agent 侧） |
| RAG | Agent 对 RAG 的调用 / RAG 组件模块前缀 |
| PRMPT | Agent 提示词 |
| QUAL | Agent 质量 / 非功能（离线评测与样例校准） |
| CORP | RAG 语料 |
| IDX | RAG 索引 |
| RET | RAG 检索 |

## 功能编号规则

- `APP-<模块>-<序号>`：WebApp  
- `AGT-<模块>-<序号>`：Agent  
- `RAG-<模块>-<序号>`：RAG  

跨组件能力拆成多条（例如「已有估值」= APP-OWN-003 + AGT-VAL-* + RAG-RET-*），以便独立验收与排期。
