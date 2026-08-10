# MyPoke.trade — MVP 实现规划（M01–M11）

**状态：** 2026-08-10（M01–M11 Done）  
**依据：** [`ADR-006`](./adr/ADR-006-three-independent-services.md) · [`ADR-007`](./adr/ADR-007-print-language-pools.md) · [`architecture.md`](./architecture.md) · [`story-mapping.md`](./story-mapping.md) · [`test-strategy.md`](./test-strategy.md)

本文件定义 **各期交付什么、闭环演示、真实依赖、明确边界**（主链 **M01–M11**）。故事批次以本文为准；与 story-mapping 冲突时回写后者。

---

## 0. MVP 功能闭环定义（硬性）

### 0.1 什么叫「功能闭环完成」

一期被标记为 **功能闭环完成**，当且仅当：

1. **端到端用户路径**在真实环境跑通（`make up` 或等价），不是「页面壳 + 假数据」。
2. **该期演示路径上实际用到的依赖全部真实**——禁止用 mock / stub / 录制回放 / 写死假结果冒充完成。
3. 路径涉及下列能力时，对应项 **必须真实**（未纳入该期路径的可不演示，但不得用假实现占坑冒充「已接通」）：

| 依赖 | 何时必须真实 |
| --- | --- |
| **TCGdex API / MCP** | 凡目录、文字搜、官方卡片、市价锚点 |
| **App PostgreSQL** | 凡账户、副本、会话 |
| **DashScope LLM**（Chat / Vision） | 凡 Agent task 在路径内 |
| **poketrade-agent** | 凡翻译 / 估价 / 以图搜 / 建议品相 /（M11）缺挂牌市价估算 |
| **poke-rag**（语料 + embedding + 索引 + retrieve） | 凡估价 C3 / prefetch /（M11）`estimate_listing` 在路径内 |
| **Resend**（或约定邮件提供方） | 凡密码重置邮件在路径内 |

4. 浏览器仍只访问 Web；「真实」指 **服务端出站真实**。

### 0.2 禁止 / 允许

| 禁止 | 允许 |
| --- | --- |
| 用 stub 宣称该期能力已闭环 | **CI** 契约/单元用 fixture（CI 绿 ≠ 闭环完成） |
| health-only / 501 骨架冒充 Agent·RAG | **运行时真实降级**（曾真实调用后超时/空结果） |
| 伪造牌价、估值、译文 | 范围裁剪：未列入该期的故事可不做 |

### 0.3 期次总览（M01–M11）

| 期 | 名称 | 闭环一句话 | 该期必真依赖 | 状态 |
| --- | --- | --- | --- | --- |
| **M01** | 浏览查卡 | 访客查 TCGdex 目录并打开官方卡片 | TCGdex | **Done** |
| **M02** | 账户回流 | 注册登录后回流到浏览/操作入口 | TCGdex · DB | **Done** |
| **M03** | 已有收藏 | 手选品相收进已有并在卡册看见 | TCGdex · DB | **Done** |
| **M04** | 想要清单 | 加入想要并在想要列表看见 | TCGdex · DB | **Done** |
| **M05** | 卡片翻译 | 官方卡片经真实 Agent 译为 UI locale | TCGdex · Agent · LLM | **Done** |
| **M06** | 估价与 RAG | 已有触发真实估价（MCP + LLM + RAG） | TCGdex · Agent · LLM · RAG · DB | **Done** |
| **M07** | 有过生命周期 | 有过记录与状态机闭环 | TCGdex · DB | **Done** |
| **M08** | 以图搜卡 | 上传照片 → 识别条 + 自动文字搜 → 官方卡片 | TCGdex · Agent · LLM(VL) | **Done** |
| **M09** | 建议品相 | 自定义图 → 真实建议品相 → 有图估价 | TCGdex · Agent · LLM(VL) · RAG · DB | **Done** |
| **M10** | 增智与体验 | prefetch、估值合计、系列/重置/DQ·PERF | 上表按路径；RAG prefetch 必真 | Done |
| **M11** | AI 市价 + 语料补全 | 无挂牌 → `estimate_listing` + AI 标注；COND-002；语料 §4 补全索引 | TCGdex · Agent · LLM · RAG | Done |

† Ready = 实现与验收脚本已绿，待产品负责人确认闭环后改 Done。

```text
M01 浏览 → M02 账户 → M03 已有 → M04 想要
  → M05 翻译 → M06 估价+RAG → M07 有过
  → M08 以图搜 → M09 品相建议 → M10 增智体验
  → M11 AI 市价补全（TCGdex 无挂牌时）
```

进程约定：M01–M04 至少 **web + Postgres**（TCGdex 出站）；**M05 起** `make up` 含 **agent**；**M06 起** 含 **rag**（此后不得撤掉真实 RAG）。**M11** 依赖 M06 的 Agent+RAG 基线，排在 M10 之后。

---

## M01 — 浏览查卡

**状态：Done**（2026-08-09）  
**一句话：** 未登录访客能浏览官方全集、文字搜索、打开官方卡片（真实 TCGdex）。

**演示：** `全集/搜索 → 官方卡片（印刷池图鉴 + USD）→ 筛选芯片可用`；可选演示繁中「皮卡丘」、日语「ピカチュウ」。

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-I18N-001 | 三语壳 + 语言三钮 | Done |
| APP-NAV-001 · APP-NAV-002 | 导航（品牌居左/四导航居中；产品名新标签开 `/readme`：Corpus·仅 zh-CN/en）；访客可浏览 | Done |
| APP-CAT-001 | 全集分段 + 筛选（`printLang`=`en`/`zh-tw`/`ja`/`all`） | Done |
| APP-SRCH-001 | 文字搜索；中文/日文名 × 对应印刷池；别名 × 跨池 | Done |
| APP-PRNT-001 | 官方卡片详情（裸 id / `zh-tw.{id}` / `ja.{id}`）；大图预览 | Done |

**不做：** 登录、收藏、Agent、RAG；简中 `/zh-cn` 产品卡池。

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（TCGdex 出站）  
- [x] 对应 AC 可演示（i18n / 导航 / 目录 / 搜索 / 官方卡片）  
- [x] 进程拓扑符合约定（web；M01 不强制 Postgres）  
- [x] 产品负责人确认闭环可用（2026-08-09）

**DoD 验证（2026-08-09）：** `npm run lint` · `tsc --noEmit` · `npm test` (64) · `npm run test:coverage`（catalog libs ≥80% lines）· `npm run test:e2e` (4) · `npm run smoke:m01`（真实 TCGdex）· ADR-007 / knowledge 已落盘  

**ADR：** [`ADR-007`](./adr/ADR-007-print-language-pools.md)（印刷池与 UI locale 分离）

---

## M02 — 账户与登录回流

**状态：Done**（2026-08-09）  
**一句话：** 用户可注册/登录/登出；受保护动作与详情操作登录后正确回流。

**演示：** `点已有/卡册 → 登录 → 回到原卡片或原列表（筛选保留）`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-ACCT-001 · APP-ACCT-002 | 注册、登录/登出；页头访客+登录 / 问候+头像 | Done |
| APP-NAV-003 · APP-NAV-004 | 卡册/想要与详情操作回流 | Done |
| APP-PRNT-002 | 入口按钮可见；未登录走回流（完整保存在 M03/M04） | Done |

**不做：** 密码重置（→ M10）；副本写入。

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（Postgres sessions；TCGdex 浏览仍可用）
- [x] 对应 AC 可演示（注册/登录/登出、卡册回流、官方卡片操作回流）
- [x] 进程拓扑符合约定（web + Postgres）
- [x] 产品负责人确认闭环可用（2026-08-09）

**DoD 验证（2026-08-09）：** `npm run lint` · `tsc --noEmit` · `npm test` · `npm run test:coverage`（catalog+auth libs ≥80% lines）· `npm run test:e2e` · `npm run smoke:m02` · ADR-008 / knowledge ops 已落盘

**ADR：** [`ADR-008`](./adr/ADR-008-opaque-db-sessions.md)（不透明 cookie + DB sessions）

---

## M03 — 已有收藏

**状态：Done**（2026-08-09）

**一句话：** 登录后手选品相保存已有副本，烟花反馈，卡册已拥有列表可见。

**演示：** `官方卡片 → 已有 → 品相 → 保存 → 烟花 → 我的卡册`（关闭/ESC → 全集并保留筛选）

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-OWN-001 | 手选品相 + 保存 + 烟花；**无**自定义图 | Done |
| APP-COND-001 | 五档 UI（稳定码 `NM|LP|MP|HP|DMG`） | Done |
| APP-BIND-001 | 已拥有列表；总价值 = 官方价或「暂无估值」 | Done |

**不做：** AI 估价、自定义图、有过写入（Tab 空壳占位）。

**验收：** `npm run smoke:m03` · `e2e/m03-owned.spec.ts`

---

## M04 — 想要清单

**状态：Done**（2026-08-09）

**一句话：** 加入想要、烟花、想要列表与官方价合计。

**演示：** `官方卡片 → 想要 → 烟花 → 想要的卡`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-WANT-001 | 一键加入 + 粉边烟花（ADR-004）；重复 → i18n | Done |
| APP-WANT-002 | 想要列表 + 官方价合计 + 筛选 | Done |

**不做：** 到手移除想要（→ M07）；AI。

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（Postgres `card_copies` wanted；TCGdex 列表 enrich）
- [x] 对应 AC 可演示（一键想要、重复提示、粉边烟花、想要列表合计）
- [x] 进程拓扑符合约定（web + Postgres）
- [x] 产品负责人确认闭环可用（2026-08-09）

**验收：** `npm run smoke:m04` · `e2e/m04-want.spec.ts`

**ADR：** [`ADR-004`](./adr/ADR-004-want-success-feedback.md)（想要成功 CTA）

---

## M05 — 官方卡片翻译

**状态：Done**（2026-08-09）

**一句话：** `zh-CN` / `ja` 下英文印刷详情经 **真实 Agent `translate`**；卡名 UI 拼 `{印刷原名}/{译文}`；失败回退印刷原名。

**演示：** `切换 locale → 打开详情（英文印刷）→ 标题见 Surskit/溜溜糖球（或日文对等）；失败则印刷原名仍可读`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-PRNT-003 | Web BFF + OfficialCard Phase B | Done |
| AGT-TR-001 | C6：`apps/agent` + DashScope | Done |
| AGT-PRMPT-001 | 版本化 prompts（本起基线） | Done |

**必真：** Agent · DashScope Chat · TCGdex `en` 事实。  
**不做：** 估价、RAG 注入（RAG 进程可尚未接入产品路径）。

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（Agent + DashScope；TCGdex `en` Phase A）
- [x] 对应 AC 可演示（zh-CN/ja 译文、详情卡名 `{印刷原名}/{译文}`、失败回退印刷原名、非 en 印刷不译）
- [x] 进程拓扑符合约定（`make up` = Postgres + Web + Agent）
- [x] 产品负责人确认闭环可用（2026-08-09）

**验收：** `npm run smoke:m05` · `e2e/m05-translate.spec.ts`

**知识：** [`ops/agent-local-translate.md`](./knowledge/ops/agent-local-translate.md)

---

## M06 — 无图估价与 RAG 基线

**状态：Done**（2026-08-09）

**一句话：** 已有流程触发 **真实估价**（用户品相 + TCGdex + **真实 RAG retrieve** + LLM）；可失败重试/无估值保存。

**演示：** `已有 → 选手选品相 → 估价进行中/结果或失败 → 仍可保存副本`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-OWN-003 · APP-VAL-001 | OwnEdit 估价 UX | Done |
| AGT-VAL-001 · AGT-VAL-003 · AGT-VAL-004 | Agent `valuate` 短路径 | Done |
| AGT-MCP-001 · AGT-RAG-001 | TCGdex HTTP + poke-rag | Done |
| RAG-CORP-001 · RAG-IDX-001 · RAG-RET-001 · RAG-RET-002 | corpus + embed + retrieve | Done |

**必真：** Agent · LLM · RAG（语料+索引+retrieve）· TCGdex · DB。  
**不做：** 有图估价、prefetch、估值合计规则。

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（Agent + DashScope Chat/Embed + RAG pgvector + TCGdex + App DB）
- [x] 对应 AC 可演示（估价结果/失败重试/无估值保存/免责；summary 跟 UI locale）
- [x] 进程拓扑符合约定（`make up` = App Postgres + RAG Postgres + Web + Agent + RAG）
- [x] 产品负责人确认闭环可用

**验收：** `npm run smoke:m06` · `e2e/m06-valuate.spec.ts`

**知识：** [`ops/rag-local-valuate.md`](./knowledge/ops/rag-local-valuate.md)

---

## M07 — 有过生命周期

**状态：Done**（2026-08-09；产品负责人确认闭环可用）

**一句话：** 有过加入/列表/详情/再操作；到手移除想要；我的卡片编辑。

**演示：** `想要→已有→不再拥有→有过 Tab→重新拥有/再次想要`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-PREV-001 … APP-PREV-004 | 有过全流 | Done |
| APP-BIND-002 | 我的卡片 | Done |
| APP-WANT-003 | 不再想要；到手移除 | Done |
| APP-CAT-002 | 已有/有过/想要角标 | Done |

**必真：** TCGdex · DB（Agent/RAG 保持 M05–M06 已接通，本路径可不调用）。  
**不做：** 以图搜、建议品相；自定义图二进制（M09）。

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（TCGdex + App DB）
- [x] 对应 AC 可演示（有过创建/列表/转换/角标/到手清想要）
- [x] 产品负责人确认闭环可用

**验收：** `npm run smoke:m07` · `e2e/m07-previous.spec.ts`

**顺带（同分支）：** 筛选芯片方案 C + 稀有度/系列选项 i18n（`filter.rarity*` · `GET /api/filters/meta?locale=`）；英文芯片疏朗（ADR-011）。

---

## M08 — 以图搜卡

**状态：Done**（2026-08-09；产品确认可用 · 含识别中图鉴扫描收尾）

**一句话：** 上传卡图 → **真实** `image_search`（VL + MCP）→ **识别中图鉴扫描** → **AI 识别条** → 回填「卡名 卡号」并**自动文字搜**（系列/稀有度/印刷语言跟识别）→ 官方卡片。

**演示：** `图片找卡上传 → 识别中（缩略图+扫描光带+进度轨）→ 识别条 + 自动搜索结果 → 点选官方卡片`（× 关闭并清空全部搜索条件）

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-SRCH-002 | 识别条 UI + 自动文字搜 + × 清空；识别中图鉴扫描 | Done |
| AGT-VISION-001 | C1 + 线索译文字段 | Done |
| （复用）AGT-MCP-001 | C2（Agent 侧候选仍用于 smoke） | Done |

**必真：** Agent · DashScope Vision（`QWEN_VL_MODEL`）· TCGdex。  
**不做：** 建议品相。

**运维：** 见 [`knowledge/ops/agent-image-search.md`](./knowledge/ops/agent-image-search.md)。旧 Agent 无路由时重启；未知路由 → `error.agent.unavailable`。

**闭环 DoD：**

- [x] 演示路径依赖真实（Agent VL + TCGdex）；Agent 已用 M08 代码重启
- [x] 对应 AC 可演示（上传 → 识别中扫描 → 识别条 → 自动搜；× 清空；失败文案非「请求无效」）
- [x] 产品负责人确认闭环可用（2026-08-09）

**验收：** `npm run smoke:m08`（Live，`test-cards/` + `gold.json`）· `e2e/m08-image-search.spec.ts`（stub BFF）  
**决策：** [ADR-012](./adr/ADR-012-image-search-print-pool.md) · [ADR-013](./adr/ADR-013-image-recognize-auto-search-clear.md) · [ADR-014](./adr/ADR-014-image-recognize-reupload-clears-search.md) · [ADR-015](./adr/ADR-015-synthesize-cdn-image-when-api-omits.md) · [ADR-016](./adr/ADR-016-image-recognize-dex-scan-loading.md) · [ADR-022](./adr/ADR-022-catalog-grid-requires-real-art.md)  
**原型：** [`18-image-search-recognize.html`](./ui-mockup/18-image-search-recognize.html) · 识别中 `?phase=loading`

---

## M09 — 自定义图与建议品相

**状态：Done**（2026-08-10，产品确认完工；含 AGT-QUAL-001 train-by-exemplars）

**一句话：** 已有可上传自定义图；**真实**建议品相（可改）；**真实**有图估价；离线样例校准作业（AGT-QUAL-001）。

**演示：** `上传照片 → AI 建议品相（可改）→ 有图估价 → 保存`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-OWN-001（补） | 自定义图上传/替换/恢复官方图 | Done |
| APP-OWN-004 | 建议品相 UX | Done |
| AGT-COND-001 | C4 | Done |
| AGT-VAL-002 | 有图 C5 | Done |
| AGT-QUAL-001 | **非功能** train-by-exemplars：标注/切分/A/B → `selected-exemplars.json`；闸门 14 身份 / 50 held-out；见 [`agent/train-by-exemplars.md`](./agent/train-by-exemplars.md) | Done |

**必真：** Agent · VL · RAG（估价）· TCGdex · DB。
**不做：** PSA/CGC 评级尺度输出；有过/想要表面引入自定义图。

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（Agent VL + RAG + TCGdex + DB）
- [x] `npm run smoke:m09` 通过（Live；品相闸门为 `exemplars-split.json` 50 held-out，无 split 时回退 `condition-gold.json`）
- [x] 对应 AC 可演示（上传→AI 提示→预填品相可改→有图估价→保存；失败可手选；恢复官方图）
- [x] 进程拓扑符合约定（`make up` = Postgres + Web + Agent + RAG）
- [x] 产品负责人确认闭环可用
- [x] AGT-QUAL-001：`train:exemplars` 首跑产物与 delta 已发布（`selected-exemplars.json`）

**验收：** `npm run smoke:m09`（Live，50 held-out / 回退 `condition-gold.json`）· `e2e/m09-suggest-condition.spec.ts`（stub BFF）· `npm run train:exemplars`（opt-in 离线）  
**决策：** ADR-017（邻档容差）· ADR-018（自定义图本地 FS · **已由 ADR-029 废止为部署首选**）· ADR-019（few-shot 视觉示例）· ADR-021（结构损伤扫描 / HP↔DMG）· ADR-023（`image_search` few-shot）· ADR-025（150/50 held-out 品相闸门，AGT-QUAL-001）· ADR-029（用户图勿落本地盘）

---

## M10 — 增智与体验打磨

**状态：Done**（2026-08-10；产品确认完工）

**一句话：** 系列页、密码重置、DQ/PERF；**真实 prefetch**；卡册总价值改为估值合计。

**演示：**  
`A. 打开官方卡片 → prefetch 不阻塞详情`  
`B. 卡册总价值 = 估值之和`  
`C. 系列浏览 / 重置密码 / 来源时间与分段体验`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-SET-001 | 系列总览 | Done |
| APP-ACCT-003 | 密码重置（真实邮件） | Done |
| APP-DQ-001 · APP-PERF-001 | 数据质量与性能体验（`priceSource=tcgdex`；`ai` 渲染 → M11） | Done |
| APP-BIND-001（规则升级） | 总价值 = 估值合计 USD | Done |
| RAG prefetch | Web 异步真实 prefetch + in-process TTL cache | Done |

**必真：** RAG prefetch（in-process TTL cache + Next.js `after()`）· Resend（密码重置邮件）· TCGdex（系列页）· DB（密码重置 token）。  

**闭环 DoD（本期待勾）：**

- [x] 演示路径依赖真实（RAG prefetch + Resend + TCGdex + DB）
- [x] 对应 AC 可演示（prefetch 非阻塞、估值合计、系列页、密码重置、来源时间、分段加载）
- [x] 进程拓扑符合约定（`make up` = Postgres + Web + Agent + RAG）
- [x] i18n：所有新增用户可见文案均为 `en` / `zh-CN` / `ja` 三语 key，无硬编码
- [x] 产品负责人确认闭环可用（2026-08-10）

**验收：** `npm run smoke:m10`（Live，A/B/C 三路径）· `e2e/m10-*.spec.ts`（prefetch / binder-total / set-page / reset-password / perf）  
**决策：** [ADR-026](./adr/ADR-026-rag-prefetch-in-process-cache.md)（RAG prefetch in-process TTL cache）· [ADR-027](./adr/ADR-027-password-reset-token-model.md)（密码重置 token 模型）  
**知识：** [`ops/rag-prefetch.md`](./knowledge/ops/rag-prefetch.md) · [`ops/password-reset.md`](./knowledge/ops/password-reset.md)

---

## M11 — AI 市价补全 + 品相 few-shot 强化 + 语料补全

**状态：Done**（2026-08-10；产品负责人确认闭环可用）

**一句话：** TCGdex 无 USD 挂牌时 Agent+RAG 给出印刷版参考市价并标明 AI；生产加载经测量的品相 few-shot；按 [`rag-design.md`](./rag/rag-design.md) §4 **补全并可索引**全部约定语料主题（不留语料产品债）。

**与 M06 的区别（硬边界）：**

| | M06 `valuate`（副本估价） | M11 `estimate_listing`（市价补全） |
| --- | --- | --- |
| 对象 | **已有副本**（含用户品相） | **印刷版**目录/详情市价行 |
| 触发 | 品相确定后 | TCGdex 挂牌价为空之后 |
| 输入 | `tcgdex_card_id` + `condition_code`（+可选图） | `tcgdex_card_id`（无用户品相） |
| 展示 | 副本估值条 / 卡册估值合计 | 网格与官方卡片的「市价」位；`priceSource=ai` |
| 禁止 | 冒充官方鉴定 | 冒充 TCGdex/TCGPlayer 挂牌；有真实挂牌时 **不得** 用 AI 覆盖 |

**演示（闭环）：**  
`A. 打开无 TCGdex USD 的印刷版 → 暂无价格 → Agent+RAG 补全参考市价 → 可见 AI 标注 → 失败可重试`  
`B. suggest_condition 生产路径加载 selected-exemplars（或等价配置）· smoke:grading / smoke:m09 闸门仍绿`  
`C. npm run rag:index 后 retrieve 覆盖 condition / valuation / variant / auth 约定主题`

| 故事 | 备注 | 状态 |
| --- | --- | --- |
| APP-PRICE-001 | Web：缺挂牌时异步请求 AI 市价；展示 AI 标记与免责 | Done |
| APP-DQ-001（补） | UI 渲染 `priceSource=ai` 与 AI 市价免责（M10 已预留 key） | Done |
| AGT-LIST-001 | Task `estimate_listing`（C7 + C2 + C3） | Done |
| AGT-LIST-002 | 合规：AI 市价免责；有 MCP 挂牌则拒绝覆盖 | Done |
| AGT-COND-002 | 品相 few-shot：生产加载 `selected-exemplars.json`（AGT-QUAL-001 产物）；缺配置时回退 `origin=grading`；`smoke:grading` 仍为校准闸门 | Done |
| AGT-RAG-001（复用） | C3 retrieve 服务估价 / 市价语境 | Done（M06） |
| RAG-CORP-002 | **语料补全：** 按 rag-design §4.1–4.4 落盘并索引全部约定 `source_id`（含自写缺口 + 经审核的公开摘要）；市价语义主题须支撑 `estimate_listing` | Done |
| RAG-IDX-001（复用） | 语料更新后重建索引 | Done（M06 基线；M11 随 CORP-002 再跑） |
| RAG-RET-001（复用） | Top-k；市价 / 品相 / 变体 / 真伪主题可检索 | Done（M06） |

**必真：** TCGdex（确认无挂牌）· Agent · LLM · RAG（含补全后索引）。  
**边界：** 不得用 AI 改写已有 TCGPlayer/TCGdex 挂牌价；不得用 `estimate_listing` 替代 M06 副本品相估价；不得在用户请求路径上做实时爬虫 ingest。

**前置：** M06 Agent+RAG 基线；M10 DQ/`pricing` 解析与 prefetch。

**闭环 DoD（本期待勾）：**

- [x] 演示路径 A/B/C 依赖全部真实  
- [x] `priceSource=ai` 仅在无挂牌补全成功时展示；有挂牌绝不覆盖  
- [x] `knowledge/corpus/` 满足 RAG-CORP-002 清单且 `rag:index` + retrieve 抽样通过  
- [x] AGT-COND-002 生产加载路径可演示；闸门 smoke 绿  
- [x] 产品负责人确认：「M11 功能闭环可用？」（2026-08-10）

**验收：** `npm run smoke:m11`（Live）· `e2e/m11-ai-listing` · `smoke:grading` / `smoke:m09` · `rag:verify-corpus` + `rag:index`

**DoD 验证（2026-08-10）：** `npm run lint`（0 errors）· `tsc --noEmit` · `npm test`（311）· `test:coverage`（`CatalogPriceSlot` + `estimate-listing` lines ≥80%）· `e2e/m11-ai-listing`（2）· `smoke:m11`（Live）· `smoke:grading`（8/10 PASS）· `rag:verify-corpus`（33 ids）· ADR-028 · knowledge `ops/m11-ai-listing`

---

## 1. 依赖关系

```mermaid
flowchart LR
  M01[M01 浏览] --> M02[M02 账户]
  M02 --> M03[M03 已有]
  M02 --> M04[M04 想要]
  M03 --> M05[M05 翻译]
  M03 --> M06[M06 估价+RAG]
  M04 --> M07[M07 有过]
  M03 --> M07
  M06 --> M07
  M05 --> M08[M08 以图搜]
  M06 --> M09[M09 建议品相]
  M08 --> M09
  M07 --> M10[M10 增智]
  M09 --> M10
  M06 --> M11[M11 AI市价补全]
  M10 --> M11
```

| 规则 | 说明 |
| --- | --- |
| 串行主链 | M01→M02→M03 建议严格顺序 |
| M04 | 可与 M03 并行（皆依赖 M02） |
| M05 / M06 | 皆依赖 M03；建议 M05 先于或并行 M06（Agent 基线） |
| M07 | 依赖 M03+M04；估价展示非必须但建议 M06 已完成 |
| M08 / M09 | 依赖 Agent；M09 依赖 M06 RAG |
| M10 | 十期内收尾；依赖收藏与估价基线 |
| M11 | 依赖 M06 RAG + M10 DQ/prefetch；含 AI 市价、COND-002、语料补全（RAG-CORP-002） |

---

## 2. 测试 vs 闭环验收

| 活动 | stub/fixture | 宣称闭环完成 |
| --- | --- | --- |
| PR CI | 允许 | **否** |
| **该期 MVP 闭环验收** | **禁止**冒充该期路径依赖 | 仅当 §0 + 该期演示通过 |

每期 DoD：

- [ ] 该期演示路径依赖全部真实  
- [ ] 对应 AC 可演示  
- [ ] 进程拓扑符合该期约定  
- [ ] 产品负责人确认：「该期功能闭环可用？」

详见 [`test-strategy.md`](./test-strategy.md) §0。

---

## 3. 与旧三期对照

| 旧三期 | 十期映射 |
| --- | --- |
| 旧 M1（收藏+译+估+RAG） | **M01–M06** |
| 旧 M2（生命周期+Vision） | **M07–M09** |
| 旧 M3（prefetch+合计） | **M10**（及 RAG 扩展） |

闭环原则不变：**路径上用到的 LLM/API/Agent/RAG 必须真实**；粒度变细后，早期期次可不演示尚未排入的 AI/RAG。

---

## 4. 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-10 | **M11 产品确认完工：** `estimate_listing` + `priceSource=ai` UI；RAG-CORP-002（corpus_version 2 · 33 source_ids）；AGT-COND-002；`smoke:m11` / `e2e/m11-ai-listing` / `smoke:grading` / `rag:verify-corpus`；ADR-028 · knowledge `ops/m11-ai-listing`；分支 `12-M11` |
| 2026-08-10 | **APP-NAV-001 文档同步：** 对外 `/readme`（原型 `22`）写明 Corpus、三服务卡片、仅 zh-CN/en；顶栏产品名新标签入口见 knowledge `header-brand-readme` |
| 2026-08-10 | **M11 Done（待产品确认）：** `estimate_listing` + `priceSource=ai` UI；RAG-CORP-002（corpus_version 2 · 33 source_ids）；AGT-COND-002 闸门绿；`smoke:m11` / `e2e/m11-ai-listing`；ADR-028 |
| 2026-08-10 | **规格整理：** 模糊项（AGT-COND-002、语料补全 RAG-CORP-002）并入 **M11**；删除已取消 APP-OWN-002 与重复「产品外不做」列举；M10 仅保留已交付 prefetch/体验打磨 |
| 2026-08-10 | **M10 产品确认完工**：prefetch / 估值合计 / 系列页 / 密码重置（Resend 域名 `mypoke.trade`）/ DQ·PERF；分支 `11-M10`；下一期 **M11** |
| 2026-08-10 | **M10 Done**：RAG prefetch（in-process TTL cache + Next.js `after()`）+ 估值合计 + 系列页 + 密码重置（Resend）+ DQ/PERF（priceSource、keepPreviousData、infinite query）；`smoke:m10` / `e2e/m10-*`；ADR-026/027；下一期 **M11** |
| 2026-08-10 | **M09 产品确认完工（含 AGT-QUAL-001）**：自定义图 + `suggest_condition` + 有图估价 + train-by-exemplars；`smoke:m09`（50 held-out）/ `e2e/m09`；ADR-017/018/019/021/023/024/025；下一期 **M10** |
| 2026-08-10 | Retrospective：ADR-025（分层 held-out 品相闸门）；`ops/train-exemplars` runbook；`test-cards-pack` 同步 |
| 2026-08-10 | **AGT-QUAL-001 Done（归属 M09）**：train-by-exemplars 产品确认完工 — Phase 0–2 脚本与首跑产物（`exemplars-clue-gold.json` / `exemplars-split.json` / `selected-exemplars.json` + delta）；ADR-019/023 |
| 2026-08-10 | 新增 **AGT-QUAL-001**（非功能）：将 [`train-by-exemplars.md`](./agent/train-by-exemplars.md) 写入需求/故事/AC；排入 **M09**；决策 ADR-019/023 |
| 2026-08-10 | **M09 产品确认完工**：自定义图 + `suggest_condition` + 有图估价闭环；`smoke:m09` / `e2e/m09`；收尾含结构损伤扫描（ADR-021）、印刷语言八池（ADR-020，搜卡连带）、OCR 错号→仅名回退；AGT-COND-002 few-shot 续 **M10** |
| 2026-08-09 | **M09 Done（实现）**：`suggest_condition`（真实 VL）+ `smoke:m09`（14 卡金标 100%）+ 自定义图上传/替换/恢复 + 有图估价（AGT-VAL-002）；ADR-017/018 |
| 2026-08-09 | **M09 Doing**：测试策略加 Condition smoke（`smoke:m09` + `condition-gold.json` + 邻档容差）；品相金标待产品负责人提供 |
| 2026-08-09 | **M08 产品确认完工**：含识别中图鉴扫描收尾、再上传清空、CDN 补图；ADR-012…016；下一期 **M09** |
| 2026-08-09 | **M08 Ready†**：`image_search` + `test-cards/gold.json` + `smoke:m08`；待产品确认 |
| 2026-08-09 | **M08 UX**：识别条原型 `18` 确认；Agent 404→`error.agent.unavailable`；Doing 实现中 |
| 2026-08-09 | **M08 Done**：自动搜 + × 清空（ADR-013）；产品确认可用 |
| 2026-08-09 | **M07 标记 Done**；产品负责人确认闭环；筛选选项 i18n + 英文芯片疏朗（ADR-011） |
| 2026-08-09 | APP-PRNT-003 变更：详情卡名 UI 拼 `{印刷原名}/{译文}`；translate API 仍纯译文；四入口共用 |
| 2026-08-09 | **M07 Ready†**：有过生命周期 + 角标 + 到手清想要；待产品确认 |
| 2026-08-09 | **M06 标记 Done**；产品负责人确认闭环；summary locale + translate 兜底 |
| 2026-08-09 | **M06 Ready†**：poke-rag + valuate + OwnEdit；待产品确认闭环 |
| 2026-08-09 | **M05 标记 Done**；产品负责人确认闭环；knowledge `ops/agent-local-translate` |
| 2026-08-09 | **M02 标记 Done**；产品负责人确认闭环；ADR-008 |
| 2026-08-09 | **M01 标记 Done**；总览加状态列；ADR-007 |
| 2026-08-09 | 文档/原型同步日语印刷：`filter-demo` 选项、`rag` printLang=`ja`、story CAT/SRCH |
| 2026-08-09 | M01：印刷语言增加 `ja`；`all`=en+zh-tw+ja；稳定引用 `ja.{id}` |
| 2026-08-09 | M01：印刷语言 `en`/`zh-tw`/`all`；中文搜索繁中池；物种别名表；文档同步 |
| 2026-08-09 | 新增未来期 **M11**：TCGdex 无 USD 挂牌时 Agent+RAG `estimate_listing`，UI 标注 AI；与 M06 副本估价分离 |
| 2026-08-09 | 三期初版 → 闭环须真实依赖 |
| 2026-08-09 | **改为十期** M01–M10；闭环按「路径所用依赖必真」缩放 |
