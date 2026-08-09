# MyPoke.trade — Story Mapping

依据 [`requirement.md`](./requirement.md) 分解。验收条件列指向 AC 文档：

- WebApp：[`app/app-ac.md`](./app/app-ac.md)
- Agent：[`agent/agent-ac.md`](./agent/agent-ac.md)
- RAG：[`rag/rag-ac.md`](./rag/rag-ac.md)

相关规格：[`architecture.md`](./architecture.md) · [`tech-spec.md`](./tech-spec.md) · **[`mvp-plan.md`](./mvp-plan.md)**（三期实现规划，批次以该文档为准）· [`ADR-006`](./adr/ADR-006-three-independent-services.md)

### MVP 批次约定（2026-08-09 重规划）

三期均交付可演示闭环；**WebApp · Agent · RAG 始终为独立进程**（M1 起 Agent/RAG 可为 health + 降级壳）。

| 批次 | 闭环 | 一句话 | 服务重心 |
| --- | --- | --- | --- |
| **M1** | 查卡 → 登录 → 已有/想要 | 找到一张卡，手选品相收进清单 | **WebApp**；Agent/RAG 仅骨架 |
| **M2** | 生命周期 + Agent 辅助 | 有过闭环；以图搜 / 建议品相 / 估价 / 翻译 | **Agent 接通**；RAG 空降级即可 |
| **M3** | RAG 增智 | 语料索引 + C3 注入；估值合计；prefetch | **RAG 完整** |

范围裁剪摘要（细节见 [`mvp-plan.md`](./mvp-plan.md)）：

- **M1**：手选品相保存（自定义图 → M2）；卡册总价值官方价或「暂无估值」；有过入口可露、完整流 M2；三语 UI 壳，卡片正文可仍英文；`make up` 起三进程。
- **M2**：有过/角标/系列/密码重置/DQ·PERF；**真实 Agent**（`image_search` / `suggest_condition` / `valuate` / `translate`）；估价允许 `rag.unavailable`。
- **M3**：RAG 语料·索引·retrieve·prefetch；`AGT-RAG-001`；卡册总价值改为估值合计。

---

## 第一部分：Product Backlog（功能列表）

| 序号 | 组件 | 模块 | 功能编号 | 功能说明 | 验收条件 | MVP 批次 | 状态 |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 1 | WebApp | I18N | APP-I18N-001 | 全局 UI i18n；locale：zh-CN（默认）、ja、en；页头始终展示横向语言三钮（与黄圆头像区分） | [AC](./app/app-ac.md) | M1 | ToDo |
| 2 | WebApp | NAV | APP-NAV-001 | 主导航四菜单；默认落地官方全集；有过为卡册 Tab | [AC](./app/app-ac.md) | M1 | ToDo |
| 3 | WebApp | NAV | APP-NAV-002 | 未登录可浏览全集/搜索/系列/官方卡片 | [AC](./app/app-ac.md) | M1 | ToDo |
| 4 | WebApp | NAV | APP-NAV-003 | 未登录访问卡册/想要 → 登录；成功后回流并保持搜索条件 | [AC](./app/app-ac.md) | M1 | ToDo |
| 5 | WebApp | NAV | APP-NAV-004 | 未登录点已有/有过/想要 → 登录；成功后回到同一官方卡片 | [AC](./app/app-ac.md) | M1 | ToDo |
| 6 | WebApp | ACCT | APP-ACCT-001 | 用户注册（姓名、邮箱、可选头像、经验等级、密码） | [AC](./app/app-ac.md) | M1 | ToDo |
| 7 | WebApp | ACCT | APP-ACCT-002 | 邮箱密码登录与登出；页头问候与头像 | [AC](./app/app-ac.md) | M1 | ToDo |
| 8 | WebApp | ACCT | APP-ACCT-003 | 通过邮箱重置密码 | [AC](./app/app-ac.md) | M2 | ToDo |
| 9 | WebApp | CAT | APP-CAT-001 | 官方全集网格、筛选芯片、分段加载、官方图与 USD 价快照 | [`app/app-ac.md`](./app/app-ac.md) | M1 | ToDo |
| 10 | WebApp | CAT | APP-CAT-002 | 登录用户布尔角标：已有 / 有过 / 想要（不显示 ×N） | [AC](./app/app-ac.md) | M2 | ToDo |
| 11 | WebApp | SRCH | APP-SRCH-001 | 按卡名/系列代码/卡号文字搜索 + 筛选芯片（未登录可用） | [AC 筛选](./app/app-ac.md) | M1 | ToDo |
| 12 | WebApp | SRCH | APP-SRCH-002 | 以图搜卡：上传 → Agent `image_search`（C1、C2）→ 候选网格、消歧、失败空态 | [AC](./app/app-ac.md) | M2 | ToDo |
| 13 | WebApp | SET | APP-SET-001 | 系列总览：系列内网格、稀有度/印刷语言筛选、分段加载 | [AC](./app/app-ac.md) | M2 | ToDo |
| 14 | WebApp | PRNT | APP-PRNT-001 | 官方卡片：官方图、描述+信息、价格摘要与来源时间、可关闭（无免责声明条） | [AC](./app/app-ac.md) | M1 | ToDo |
| 15 | WebApp | PRNT | APP-PRNT-002 | 官方卡片操作入口：已有 / 有过 / 想要（与我的卡片分离） | [AC](./app/app-ac.md) | M1 | ToDo |
| 15a | WebApp | PRNT | APP-PRNT-003 | 官方卡片：TCGdex 英文明文 + Agent 译为当前 locale；失败回退英文 | [AC](./app/app-ac.md) | M2 | ToDo |
| 16 | WebApp | OWN | APP-OWN-001 | 点击已有：加入已有·品相编辑；M1 手选品相+保存+烟花；自定义图在 M2 补齐 | [AC](./app/app-ac.md) | M1 | ToDo |
| 17 | WebApp | OWN | APP-OWN-002 | ~~还有一张~~（已取消：成功反馈改为返回卡片详情；再收同卡再次点官方「已有」） | — | — | Cancelled |
| 18 | WebApp | OWN | APP-OWN-003 | 已有流程估价：Agent C2+C5（C3 可空降级）；展示结果/失败占位 | [AC](./app/app-ac.md) | M2 | ToDo |
| 18a | WebApp | OWN | APP-OWN-004 | 上传照片后 Agent C4 建议品相（可改）；建议失败可手选 | [AC](./app/app-ac.md) | M2 | ToDo |
| 19 | WebApp | PREV | APP-PREV-001 | 点击有过 / 不再拥有：进入 `16`；保存成功→有过烟花反馈（返回卡片详情） | [AC](./app/app-ac.md) | M2 | ToDo |
| 20 | WebApp | WANT | APP-WANT-001 | 点击想要：创建想要副本；成功烟花（返回卡片详情 / 查看想要的卡）；已存在则提示；无自定义图 | [AC](./app/app-ac.md) | M1 | ToDo |
| 21 | WebApp | BIND | APP-BIND-001 | 我的卡册-已拥有：列表、筛选、分段加载；M1 总价值=官方价或「暂无估值」；M3 改为估值合计 | [AC](./app/app-ac.md) | M1 | ToDo |
| 22 | WebApp | BIND | APP-BIND-002 | 我的卡片（已有）：同 06 布局；保存更改；不再拥有→`16`；从我的卡册中移除 | [AC](./app/app-ac.md) | M2 | ToDo |
| 22a | WebApp | PREV | APP-PREV-004 | 有过的卡片 `16`：同 10 壳；横向原因；05/09/10 三入口同一页 | [AC](./app/app-ac.md) | M2 | ToDo |
| 23 | WebApp | PREV | APP-PREV-002 | 我的卡册-有过 Tab：卡片网格、官方价合计、有过的卡片详情 | [AC](./app/app-ac.md) | M2 | ToDo |
| 24 | WebApp | PREV | APP-PREV-003 | 有过：重新拥有、再次想要、从我的卡册中移除 | [AC](./app/app-ac.md) | M2 | ToDo |
| 25 | WebApp | WANT | APP-WANT-002 | 想要的卡列表：官方图、官方价总价值、分段加载 | [AC](./app/app-ac.md) | M1 | ToDo |
| 26 | WebApp | WANT | APP-WANT-003 | 不再想要；已经拥有后到手即从想要移除 | [AC](./app/app-ac.md) | M2 | ToDo |
| 27 | WebApp | COND | APP-COND-001 | 品相五档枚举 UI（稳定码存储；i18n 展示） | [AC](./app/app-ac.md) | M1 | ToDo |
| 28 | WebApp | VAL | APP-VAL-001 | 估值进行中软提示（约 10s）、失败错误、显式重试一次、可无估值保存 | [AC](./app/app-ac.md) | M2 | ToDo |
| 29 | WebApp | DQ | APP-DQ-001 | 价格/图鉴展示来源时间；缺数据占位；USD 默认；非官方免责文案 | [AC](./app/app-ac.md) | M2 | ToDo |
| 30 | WebApp | PERF | APP-PERF-001 | 列表分段加载；价格刷新时先展示已存收藏；遵守时延目标展示 | [AC](./app/app-ac.md) | M2 | ToDo |
| 30a | Agent | VISION | AGT-VISION-001 | C1：LLM 从卡片照片读取可检索线索（名/号/系列等） | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 31 | Agent | VAL | AGT-VAL-001 | C5：无自定义图 — 用户品相 + TCGdex（+ 可选 RAG）→ 结构化估值 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 32 | Agent | VAL | AGT-VAL-002 | C5：有自定义图 — 用户最终品相 + 照片 + TCGdex（+ 可选 RAG）→ 估值 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 32a | Agent | COND | AGT-COND-001 | C4：分析自定义照片，映射五档品相枚举，返回建议稳定码供 UI 预填 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 33 | Agent | VAL | AGT-VAL-003 | 估值失败/超时：明确错误码；禁止静默成功；支持一次显式重试 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 34 | Agent | VAL | AGT-VAL-004 | 估值结果含免责：不得表述为官方/店铺/平台估值 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 35 | Agent | MCP | AGT-MCP-001 | C2：经 TCGdex MCP 定位印刷版 / 取图鉴与 USD 市价锚点 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 36 | Agent | RAG | AGT-RAG-001 | C3：调用 Poke-RAG 检索片段并纳入估价（及品相语境） | [AC](./agent/agent-ac.md) | M3 | ToDo |
| 37 | Agent | PRMPT | AGT-PRMPT-001 | 智能体提示词独立文件并纳入版本控制 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 37a | Agent | TR | AGT-TR-001 | C6：卡片相关文本在 en / zh-CN / ja 间互译 | [AC](./agent/agent-ac.md) | M2 | ToDo |
| 38 | RAG | CORP | RAG-CORP-001 | 版本化知识语料（品相标准、估价注意、免责等） | [AC](./rag/rag-ac.md) | M3 | ToDo |
| 39 | RAG | IDX | RAG-IDX-001 | 语料切块、嵌入与索引构建/更新流水线 | [AC](./rag/rag-ac.md) | M3 | ToDo |
| 40 | RAG | RET | RAG-RET-001 | 按查询检索 top-k 片段并返回可追溯 source_id | [AC](./rag/rag-ac.md) | M3 | ToDo |
| 41 | RAG | RET | RAG-RET-002 | 空检索/超时可降级不拖垮 Agent（M2 行为壳；M3 巩固） | [AC](./rag/rag-ac.md) | M2 | ToDo |

**批次计数（主表）：** M1 = 16 · M2 = 26 · M3 = 4（另：`APP-BIND-001` 估值合计规则在 M3 升级；细节以 [`mvp-plan.md`](./mvp-plan.md) 为准）  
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
**I want to** 打开应用即进入官方全集，并通过四菜单导航  
**So that** 我能快速找到全集、卡册、想要与账户  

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

**As a** 忘记密码的用户  
**I want to** 通过邮箱重置密码  
**So that** 我能重新访问账户  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 CAT（官方全集）

#### APP-CAT-001 — 全集浏览

**As a** 收藏者  
**I want to** 以分段加载的网格浏览全目录并按系列/稀有度/**印刷语言**筛选（芯片 `维度 · 当前值`），看到 USD 价与官方图  
**So that** 我能高效查找印刷版  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-CAT-002 — 收藏角标

**As a** 已登录收藏者  
**I want to** 在全集卡片上看到已有/有过/想要是否点亮  
**So that** 我无需进入卡册就知道某张卡与我的关系  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

---

### 模块 SRCH（搜索）

#### APP-SRCH-001 — 文字搜索

**As a** 访客或收藏者  
**I want to** 按卡名、系列代码或卡号搜索并看到匹配印刷版，且能用与全集相同的三枚筛选芯片缩小结果  
**So that** 我能快速定位目标卡  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-SRCH-002 — 以图搜卡

**As a** 访客或收藏者  
**I want to** 上传卡片照片，经智能体读卡并在 TCGdex 中匹配，获得候选并在多版本中选择正确印刷版  
**So that** 我不记得编号时也能找到卡  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-VISION-001 · AGT-MCP-001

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
**I want to** 打开官方卡片时看到基于 TCGdex 英文的自动译文，并在失败时仍能读到英文原文  
**So that** 我能用母语理解图鉴内容且不被假「官方本地化」误导  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-TR-001 · APP-I18N-001  
MVP：M2

---

### 模块 OWN（已有）

#### APP-OWN-001 — 加入已有

**As a** 已登录收藏者  
**I want to** 选择品相、可选上传自定义照片并保存为一条已有副本（加入已有·品相编辑弹层）  
**So that** 我的实体卡被单独记录  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-OWN-002 — 还有一张（已取消）

**Status:** Cancelled（2026-08-09）  
**原因：** 已有 / 有过 / 想要成功反馈统一为「返回卡片详情」+ 清单次 CTA；不再提供成功反馈上的「还有一张」。  
**替代：** 同一印刷版再收一张 → 再次在官方卡片点「已有」并保存（见 APP-OWN-001）。

#### APP-OWN-003 — 已有流程触发估值

**As a** 已登录收藏者  
**I want to** 在已有流程中看到基于**我最终确认的品相**、TCGdex 与 Poke-RAG（及可选照片）的估价结果或失败占位  
**So that** 我知道这张副本的参考价值（非官方）  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-VAL-001 / AGT-VAL-002 · AGT-MCP-001（AGT-RAG-001 在 M3 增智；M2 允许 RAG 空降级）  
MVP：M2

#### APP-OWN-004 — 上传后 AI 建议品相（可改）

**As a** 已登录收藏者  
**I want to** 上传自定义照片成功后看到说明提示，并获得 AI 预填的品相建议，且能改成我认为正确的档位  
**So that** 我能更快填品相，又不会被错误建议锁死  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-COND-001（能力 C4）  
MVP：M2（自定义图上传 UI 与 AI 建议同属 M2）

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

#### APP-PREV-003 — 重新拥有 / 再次想要 / 从我的卡册中移除

**As a** 已登录收藏者  
**I want to** 对有过副本重新拥有、再次加入想要或从我的卡册中移除  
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
**I want to** 浏览已有副本网格、按系列/稀有度/印刷语言筛选，并看到总价值（M1：官方价合计或「暂无估值」；M3：副本估值合计）  
**So that** 我掌握当前收藏规模与参考价值  

验收条件：[`app/app-ac.md`](./app/app-ac.md)

#### APP-BIND-002 — 我的卡片（已有副本）

**As a** 已登录收藏者  
**I want to** 在我的卡片中查看/修改自定义图与品相、保存更改；「不再拥有」进入有过的卡片页选原因；或从我的卡册中移除  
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
**I want to** 在估值较慢时看到「还需要更多时间」，失败时可重试一次，且仍能保存无估值副本  
**So that** 慢速或失败不会阻断我记录收藏  

验收条件：[`app/app-ac.md`](./app/app-ac.md)  
依赖：AGT-VAL-003

---

### 模块 DQ（数据质量展示）

#### APP-DQ-001 — 来源、占位与免责

**As a** 收藏者  
**I want to** 看到价格/图鉴更新时间、缺数占位、USD 默认展示，以及 AI 估值非官方说明  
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

#### AGT-COND-001 — 建议品相（C4）

**As a** 系统  
**I want to** 分析自定义卡图并映射到五档品相稳定码  
**So that** WebApp 能预填品相选择器供用户确认或修改  

验收条件：[`agent/agent-ac.md`](./agent/agent-ac.md)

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

## 第四部分：用户故事清单 — RAG

### 模块 CORP（语料）

#### RAG-CORP-001 — 版本化知识库内容

**As a** 知识维护者  
**I want to** 以版本控制方式维护 Pokémon 卡品相/估价等相关知识，且不依赖实时全网爬取  
**So that** 检索内容可控、可验收  

验收条件：[`rag/rag-ac.md`](./rag/rag-ac.md)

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
| CORP | RAG 语料 |
| IDX | RAG 索引 |
| RET | RAG 检索 |

## 功能编号规则

- `APP-<模块>-<序号>`：WebApp  
- `AGT-<模块>-<序号>`：Agent  
- `RAG-<模块>-<序号>`：RAG  

跨组件能力拆成多条（例如「已有估值」= APP-OWN-003 + AGT-VAL-* + RAG-RET-*），以便独立验收与排期。
