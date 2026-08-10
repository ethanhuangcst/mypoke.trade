# MyPoke.trade — 测试策略

**状态：** 草案（2026-08-09）  
**基线：** 本文件 **扩展** Cursor 规则 `common-test-strategy`（公共测试金字塔、质量清单、CI 默认 fixture-only）。冲突时取 **更严** 解释。  
**架构：** WebApp · Agent · RAG 为 **三个独立服务**（[`ADR-006`](./adr/ADR-006-three-independent-services.md)）；测试按服务拆分包与契约。  
**相关：** [`requirement.md`](./requirement.md) · [`architecture.md`](./architecture.md) · [`tech-spec.md`](./tech-spec.md) · [`mvp-plan.md`](./mvp-plan.md) · [`ui-guideline.md`](./ui-guideline.md) · [`agent/agent-design.md`](./agent/agent-design.md) · [`rag/rag-design.md`](./rag/rag-design.md)

验收规格（Gherkin）：[`app/app-ac.md`](./app/app-ac.md) · [`agent/agent-ac.md`](./agent/agent-ac.md) · [`rag/rag-ac.md`](./rag/rag-ac.md)

---

## 0. MVP 功能闭环验收 vs CI（硬性分离）

依据 [`mvp-plan.md`](./mvp-plan.md) §0（**M01–M10**；未来 **M11** AI 市价补全同闭环原则）：

| 活动 | stub / fixture / mock | 该期演示路径上的真实依赖 |
| --- | --- | --- |
| **PR / 日常 CI**（契约、单元、部分 E2E） | **允许**（确定性、控成本） | 不要求 |
| **该期 MVP 功能闭环验收** | **禁止**冒充该期路径依赖 | **必须**（按该期：可能含 TCGdex / DB / LLM / Agent / RAG） |

规则：

1. **CI 绿 ≠ 闭环完成。**
2. **闭环验收**只强制该期演示实际用到的依赖为真实（例：M01 仅 TCGdex；M05+ Agent/LLM；M06+ RAG）。不得用 stub 冒充已声明接通的能力。
3. **运行时真实降级**允许；「从未接入」不允许。
4. 建议按期 checklist / opt-in Live job，与默认 PR 门禁分开。

---

## 1. 与公共基线的关系

| 项 | 本项目 |
| --- | --- |
| 是否扩展 `common-test-strategy` | **是** |
| 是否削弱金字塔 / 质量清单 | **否** |
| 更严增量 | 见 §1.1；**闭环验收严于**公共「CI fixture-only」 |

### 1.1 更严增量（相对公共基线）

1. **CI 主线**可用 fixture / 录制契约；**该期闭环验收**须对该期路径依赖 Live（§0）。
2. **Agent 输出必须 schema 校验测试**：每个 task 的成功/失败 JSON 有契约测（Zod 或等价）。
3. **RAG 检索必须可溯源断言**：返回含 `source_id` + `corpus_version`；禁止「编造知识库引用」的假成功。
4. **i18n**：UI 断言优先 `role` / `data-testid` / message key；禁止把单一语言硬文案当唯一契约（locale 目录测除外）。
5. **静态原型**：`specs/ui-mockup/` 可用 Playwright `file://` 或静态 server 做视觉/链路烟测；**不**替代 App 集成测试，**更不**替代闭环验收。
6. **三服务隔离测**：Web / Agent / RAG 各有可独立运行的测试包；跨服务 CI 可用 HTTP stub；闭环验收对路径内服务打真实对端。

---

## 2. 工具栈

| 层 | 工具（tech-spec） | 用途 |
| --- | --- | --- |
| Unit / component | **Vitest** + **Testing Library** | 纯函数、组件、BFF helper、Agent/RAG 纯逻辑 |
| Integration / contract | Vitest（Node）+ 测试库 PostgreSQL | API 路由、DB、Orchestrator + stub 工具 |
| E2E | **Playwright** | 关键浏览器关键旅程 |
| 可选探测 | `npm run verify:apis`（脚本） | 本地/opt-in 上游连通；**不**作 PR 阻断除非约定 |

脚本约定（根 `package.json`）：`test` → Vitest；`test:e2e` → Playwright。

---

## 3. 测试金字塔（按服务）

目标比例与公共基线一致：约 **70% / 20% / 10%**（在 **各服务仓库包** 内分别近似满足）。

| 服务 | 单元 / 组件 | 集成 / 契约 | E2E |
| --- | --- | --- | --- |
| **mypoke-web** | UI、BFF、状态机、Agent/RAG **客户端** | App DB、Auth、MCP catalog；stub Agent/RAG | Playwright 旅程 |
| **poketrade-agent** | harness、schema、工具适配 | stub LLM/MCP；**HTTP stub RAG** | 可选 task 烟测（非浏览器） |
| **poke-rag** | 切块、lint、缓存键 | fixture 索引 + retrieve；stub embedding | 可选 API 烟测 |

### 3.1 Unit / component（~70%）— Web 侧重

**必测（Web）：**

- 副本状态机（已有多条；有过/想要各 ≤1；到手移除想要）
- 品相稳定码映射与校验
- 价格合计（缺估值不计；有过官方价合计）
- 筛选芯片查询参数拼装（系列 / 稀有度 / 印刷语言 `en`|`zh-tw`|`ja`|`all`）
- 物种名别名：`resolveSearchNameForLang`（跨 en/zh-tw/ja）；卡引用 `zh-tw.{id}` / `ja.{id}`
- i18n key 解析与缺 key 回退
- Zod schema（API 入参）；Agent/RAG **客户端** 错误映射
- 回流 `returnUrl` 白名单（防开放重定向）

**命名：** `should_[expected]_when_[condition]`。AAA。独立、可并行。

**Mock：** 默认 **不** mock 自有业务逻辑；可 mock 时间、随机、付费上游。持久化优先测试库 / 事务回滚。

### 3.2 Integration / contract（~20%）

**必测：**

- Auth：注册/登录/会话；未登录访问卡册/想要 → 挑战；登录回流
- Catalog / Search API：分页、筛选（含 `printLang=zh-tw`/`ja`/`all`）、官方卡片字段契约（en 裸 id / `zh-tw.` / `ja.` 前缀）
- Collection CRUD：已有 / 有过 / 想要；权限 `user_id` 强制
- 估值写入：成功落库 / 失败占位可保存
- BFF **不**把 LLM/MCP/DB 密钥暴露给客户端响应

**数据：** 独立测试库或 schema；每测隔离；禁止生产数据。

### 3.3 E2E（~10%，Playwright）

**关键旅程（真实浏览器）：**

| # | 旅程 | 断言要点 |
| --- | --- | --- |
| 1 | 访客浏览全集 → 打开官方卡片 | 可见卡名/价；底栏三状态钮 |
| 2 | 登录回流后加入已有（可 fixture 估值） | 烟花或成功壳；返回详情 / 去卡册 |
| 3 | 想要加入成功 | 主「返回卡片详情」· 次「查看想要的卡」 |
| 4 | 至少一条失败路径 | 估值失败可重试 / 搜卡空态 |

**实践（webapp-testing）：**

- `wait_for_load_state('networkidle')` 或显式 selector 后再断言
- 稳定选择器：`role` / accessible name / `data-testid`
- 避免硬编码 sleep；减动效环境可关烟花粒子
- 动态 App：用 `with_server` 或 `npm run dev` 再跑 Playwright；静态 mockup 可用 `file://`

---

## 4. 环境与密钥

| 环境 | LLM / MCP | DB | 用途 |
| --- | --- | --- | --- |
| **CI 默认** | Stub / fixture | 测试 PostgreSQL | PR 阻断 |
| **本地开发** | 可选真实 DashScope / TCGdex | 本地或容器 DB | 手测 |
| **opt-in Live** | 真实密钥（密钥库） | 隔离库 | 夜间或手动；**不**默认阻断合并 |

- 密钥仅服务端；禁止 `NEXT_PUBLIC_*` 暴露机密（tech-spec）。
- Live job 失败应告警，是否阻断由发布闸门单独约定；默认 **不** 因上游偶发抖动拦 PR。

---

## 5. CI 闸门

| Job | 内容 | 阻断 PR |
| --- | --- | --- |
| lint | ESLint | 是 |
| unit+integration | `vitest run`（含 Agent/RAG fixture 测） | 是 |
| e2e | Playwright（fixture BFF / MSW 或 test server） | 是 |
| coverage | 变更关键路径 100%；整体 ≥80%（可测模块）；M01 闸门见 `vitest.config.ts` include（catalog libs）+ Playwright 覆盖 UI | 是（达标后） |
| live-ai（opt-in） | 真实 LLM/MCP/RAG 冒烟 | **否**（默认） |

发布前建议跑一遍 live 冒烟（人工或受控流水线）。

---

## 6. WebApp 质量清单（增量）

在满足 `common-test-strategy` 质量清单之外，本产品额外勾选：

- [ ] 三流烟花成功 CTA 同构（主「返回卡片详情」）
- [ ] 页头语言三钮常显；控件 navy+pill chrome
- [ ] 筛选芯片 `维度：当前值`；印刷语言 ≠ UI locale；繁中「皮卡丘」/ 日语「ピカチュウ」可见对应印刷
- [ ] 有过路径无 AI 品相/估值
- [ ] AI 估值 / 译文失败不静默成功、不展示假价

---

## 7. Agent 自动化测试策略

**范围：** `poketrade-agent` harness、Orchestrator、工具适配器（C1–C6）、与 App 的 task 契约。  
**设计：** [`agent/agent-design.md`](./agent/agent-design.md)  
**AC：** [`agent/agent-ac.md`](./agent/agent-ac.md)

Agent 测试目标是 **契约正确、边界不破、可降级**——不是在 CI 里证明模型「永远认对喷火龙」。

### 7.1 分层

| 层 | 测什么 | 默认是否打真实 LLM |
| --- | --- | --- |
| **Unit** | Schema 校验、错误码映射、prompt 组装、图片缩略参数、tool-round 截断、来源标注 `mcp/rag/llm` | 否 |
| **Harness contract** | 给定 **录制/stub** 的 LLM tool-call 序列，循环能否正确执行工具并 `finish_*` | 否（stub LLM） |
| **Tool adapters** | `tcgdex_*` / `poke_rag_retrieve` / VL 封装：入参出参、超时、截断 | MCP/RAG 用 fixture；可选 Live |
| **Service API + Web client** | Agent HTTP task 契约；Web 鉴权后调 Agent、写库；密钥不泄漏 | stub LLM；RAG 用 HTTP stub |
| **Eval / Live（opt-in）** | 固定金标图集上的召回/品相一致率；时延 P95 | **是**（隔离 job） |

### 7.2 按 task 的自动化要点

| Task | 自动化重点 | 断言 |
| --- | --- | --- |
| `image_search` | stub VL 线索 → stub MCP 候选；无匹配；MCP 挂；**Live** 见 §7.6 + `test-cards/gold.json` | 候选形状；`NO_MATCH` / `MCP_FAILED`；无编造 id；Live：候选 ∩ acceptable ids |
| `suggest_condition` | stub VL → `finish_condition_suggestion`；空建议；**Live** 见 §7.6 + `test-cards/exemplars/exemplars-split.json`（50 held-out） | `condition_code` ∈ 五档；失败可空建议；Live：命中金标或邻档（`acceptNeighbor`） |
| `valuate` | stub MCP 价 + stub RAG + stub finish；有图（AGT-VAL-002）传 `image_ref` | `value_usd`；`sources` 三分；**不**改写用户 `condition_code`；RAG 不可用时 `rag.unavailable` 且仍可成功或明确失败 |
| `estimate_listing`（M11） | stub「无挂牌」MCP + stub RAG + finish | `price_source=ai`；有挂牌 fixture → `LISTING_EXISTS`；禁止像 marketplace 表述 |
| `translate` | stub 译文字段 | 数字/卡号/URL 不变；失败回退策略由 Orch 测 |

### 7.3 Stub / Fixture 约定

- **LLM：** 注入假客户端，按脚本返回 `tool_calls` 或最终 JSON（确定性）。
- **多模态：** 不在 CI 传真实大图；用固定 `image_ref` + stub VL 结果。
- **TCGdex：** 契约测用录制 JSON（如 `base1-4` Charizard）；Live job 可打真实 API。
- **禁止：** 在单元测里 `Math.random` 决定候选；在 CI 默认路径读生产密钥。

### 7.4 合规与安全测（Agent）

- [ ] 完成 payload 不含「官方鉴定/官方估值/官方译文」违禁模式（可用简单正则/金标负例）
- [ ] 无 DB 写工具暴露给模型 tool schema
- [ ] 响应头/JSON 无 API key
- [ ] `retryable` + `message_key` 存在；无用户可见 `"Timeout"` 字面
- [ ] `max_tool_rounds` 超限 → 结构化错误，非挂死

### 7.5 Agent 与 E2E 的边界

- E2E **不**依赖真实模型稳定认卡；BFF 在 e2e 配置下使用 stub Agent 或固定 fixture 响应。
- UI 只断言：加载态、成功壳 CTA、失败可重试、无假价格。
- Live 认卡/估价质量进 **eval 集**（§7.6），不进默认 E2E。

### 7.5.1 真实卡图测试包（`test-cards/`）

仓库根目录 [`test-cards/`](../test-cards/) 的所有实拍/下载卡图统一放在 [`test-cards/exemplars/`](../test-cards/exemplars/)（224 张，文件名 `{CONDITION}-{nnn}.jpg` 标注品相，覆盖五档 NM/LP/MP/HP/DMG；其中 14 张为项目自有的实拍日文卡，10 张为 TCGrader 人工核验样片，200 张为 TCGrader 下载样例池，缩至 ≤1024px，约 38 MiB）。每张卡在 [`exemplars/manifest.json`](../test-cards/exemplars/manifest.json) 中以 `origin` 字段标记来源（`card-search`/`grading`/`exemplars`）。M08 身份金标 [`test-cards/gold.json`](../test-cards/gold.json) 与 M09 品相金标 [`test-cards/condition-gold.json`](../test-cards/condition-gold.json) 指向 `exemplars/` 下对应的 14 张实拍卡。生产 few-shot 样例（ADR-019）与 `smoke:grading` 仅取 `origin=grading` 的 10 张。清单与用法见 [`test-cards/README.md`](../test-cards/README.md)·[`knowledge/testing/test-cards-pack.md`](./knowledge/testing/test-cards-pack.md)。

| 用途 | 是否默认 CI |
| --- | --- |
| 手工：以图搜 / 自定义图品相与有图估价 | 否 |
| Opt-in Live / Vision·Condition smoke（§7.6） | 否（`npm run smoke:m08`） |
| Vitest / 默认 Playwright 契约 | **否**（继续 stub `image_ref` / stub Agent） |

**M08 分层（APP-SRCH-002 / AGT-VISION-001）：**

| 层 | 输入 | 断言 | 默认 CI |
| --- | --- | --- | --- |
| Unit | stub clues / stub search | schema、`NO_MATCH`/`VISION_FAILED`、无编造 id | 是 |
| Integration | stub VL + fixture TCGdex | Agent HTTP / BFF 契约与 `message_key` | 是（无真实大图） |
| E2E | stub Agent 固定线索 | 上传→识别条→回填「名 号」+系列/印刷语言筛选→点搜索；× 保留结果 | 是 |
| Vision smoke | `test-cards/` + `gold.json` | 见 §7.6 | **否** |

**M09 分层（APP-OWN-001 补 / APP-OWN-004 / AGT-COND-001 / AGT-VAL-002）：**

| 层 | 输入 | 断言 | 默认 CI |
| --- | --- | --- | --- |
| Unit | stub VL → `finish_condition_suggestion`；容差工具 | `condition_code` ∈ 五档；邻档映射；空建议不抛 | 是 |
| Integration | stub Agent + fixture 图 | BFF `POST /api/agent/suggest-condition` 契约、`message_key`、鉴权；`valuate` 带 `image_ref` 不改写 `condition_code` | 是（无真实大图） |
| E2E | stub BFF 固定建议 | 上传→AI 提示→预填品相→可改→保存；失败可手选；恢复官方图；自定义图持久化 | 是 |
| Condition smoke | `test-cards/exemplars/` 50 held-out + `manifest.json` | 见 §7.6 | **否** |

### 7.6 Opt-in Eval（质量，非 PR 默认）

| 套件 | 输入 | 指标（示例） |
| --- | --- | --- |
| Vision smoke (`smoke:m08`) | [`test-cards/`](../test-cards/) + [`gold.json`](../test-cards/gold.json) | 全包候选命中率 ≥70%；`smokeCore` 子集 100%；线索 name/number 记录；P95≤20s |
| Condition smoke (`smoke:m09`) | [`test-cards/exemplars/exemplars-split.json`](../test-cards/exemplars/exemplars-split.json) 50 held-out（10/档）+ `manifest.json` | 全包建议档命中 ≥70%（`acceptNeighbor` 时邻档也算命中）；`condition_code` ∈ 五档且 `rationale` 非空；P95≤20s。无 split 时回退 [`condition-gold.json`](../test-cards/condition-gold.json) 14 张（LP/NM 单调，非真实品相闸门） |
| Exemplars tuning smoke (`smoke:exemplars`) | [`test-cards/exemplars/`](../test-cards/exemplars/) 150 tuning 池 + `selected-exemplars.json` | 150 张 leave-one-out 建议档/认卡命中 ≥70%（tuning 信号，**非**泛化闸门）；P95≤30s |
| Grading exemplar smoke (`smoke:grading`) | [`test-cards/exemplars/`](../test-cards/exemplars/) (`origin=grading` 10 张) + `manifest.json` | 10 张真图（NM/LP/MP/HP/DMG 各 2）leave-one-out 建议档命中 ≥70%（邻档容差）；校验 few-shot 视觉示例对评级的校准效果；P95≤25s |
| Valuation smoke | 固定 card_id + condition | schema 合法；相对 MCP 锚的合理区间（宽边界） |
| Latency | 各 task | P95 对照 tech-spec ≤20s 就绪目标 |

评测报告归档；回归阈值由团队约定（如每周），**不**因单次模型漂变自动红 PR（除非指标暴跌阈值已写入发布政策）。

### 7.7 故事 ↔ 测试映射（Agent）

| 故事 | 自动化落点 |
| --- | --- |
| AGT-VISION-001 | Unit clues schema + harness stub VL；Live → `smoke:m08` |
| AGT-MCP-001 | Adapter contract + failure |
| AGT-RAG-001 | 见 §8；Agent 侧断言注入片段与 `unavailable` |
| AGT-COND-001 | Harness `suggest_condition`；Live → `smoke:m09` |
| AGT-COND-002 | Unit exemplar loader（选样/缩放/缓存/缺目录降级）；Harness few-shot 注入；Live → `smoke:grading`（leave-one-out） |
| AGT-QUAL-001 | Unit：split helpers / loaders；脚本契约；Live opt-in：`train:exemplars` → `selected-exemplars.json` + delta；闸门 `smoke:m08`（14）· `smoke:m09`（50 held-out）· tuning `smoke:exemplars`（150） |
| AGT-VAL-001/002 | Harness `valuate` ± image；有图 Live → `smoke:m09`（估价段） |
| AGT-VAL-003/004 | 错误码、免责、违禁语 |
| AGT-TR-001 | Translate schema + 保留数字 |
| AGT-PRMPT-001 | 仓库存在 `src/prompts/` 文件；`src/agent/prompts.test.ts` + 可选 bundle fingerprint |

---

## 8. RAG 自动化测试策略

**范围：** 语料元数据、切块/嵌入构建、Retriever、prefetch 缓存、与 Agent C3 契约。  
**设计：** [`rag/rag-design.md`](./rag/rag-design.md)  
**AC：** [`rag/rag-ac.md`](./rag/rag-ac.md)

RAG 测试目标是 **索引正确、检索可复现、失败可降级**——不是在 CI 里训练或评估 embedding 模型本身的「语义智商」。

### 8.1 分层

| 层 | 测什么 | 默认是否打真实 Embedding API |
| --- | --- | --- |
| **Unit** | frontmatter 校验、切块边界、topic 过滤、缓存键格式、超时包装 | 否 |
| **Corpus lint** | `knowledge/corpus/`（或约定路径）文件必填字段、禁止入库类型 | 否 |
| **Index job** | 对 **fixture 语料** 跑 build-index → 测试库 pgvector | Embedding：**可 stub 向量** 或 opt-in 真实 |
| **Retriever integration** | `retrieve(request)` top-k、`source_id`、`corpus_version`、`cacheHit` | 用已建 fixture 索引 |
| **Agent 接合** | `poke_rag_retrieve` 工具适配 + C5 降级 | stub retriever |
| **Live（opt-in）** | 真实 embedding + 小语料召回人工金标 query | 是 |

### 8.2 按故事的自动化要点

| 故事 | 自动化重点 | 断言 |
| --- | --- | --- |
| RAG-CORP-001 | Corpus lint / CI 检查 | `source_id`, `topics`, `locale`, `corpus_version`, `license_note`；无 TCGdex 实时牌价行当语料 |
| RAG-CORP-002 | M11 语料补全验收 | rag-design §4.1–4.4 约定 `source_id` 齐套；`rag:index` + retrieve 抽样（valuation / condition / auth） |
| RAG-IDX-001 | build-index on fixture | chunk 行写入；失败保留旧 `corpus_version` |
| RAG-RET-001 | retrieve top-k | 1…k 条；含 `source_id`；可按 `purpose` / topics 过滤 |
| RAG-RET-002 | 空索引 / 超时 / 空 top-k | 空数组或降级信号；**不抛垮** Orch；不编造摘录 |
| AGT-RAG-001 | Agent 调 C3 | 片段进入上下文；`rag.unavailable` 时估价路径仍测得通 |

### 8.3 Fixture 语料

- 维护 **最小金标语料包**（数个 Markdown + 固定 `corpus_version`），专供测试，与生产语料分离或子集。
- Embedding：CI 可用 **确定性假向量**（如 hash→固定维）验证管道；语义召回留给 Live。
- Prefetch：测「详情 200 不依赖 prefetch 成功」；缓存键 `rag:cache:{card}:{condition}:{purpose}`。

### 8.4 禁止与降级断言

- [ ] 用户请求路径 **不** 触发爬网或全量建索引
- [ ] 检索超时 → C5 可继续且标记知识不可用（对接 agent-ac）
- [ ] 空 top-k → Agent 不得输出「根据知识库…」类假引用（可在 Agent 合规测共享负例）
- [ ] 日志可测字段含 `corpus_version`、`source_ids`；**不含**完整 embedding 向量 dump

### 8.5 RAG 与 E2E 的边界

- E2E 不验证「某张卡检索到某篇 Help 文」。
- E2E 最多验证：估价进行中 / 失败占位 / 仍可保存（RAG 在服务端 stub）。
- 语料 PR：跑 **corpus lint** +（若改 ingest）index fixture 测。

### 8.6 Opt-in Live（RAG）

| 套件 | 内容 |
| --- | --- |
| Embed+index smoke | 真实 DashScope embedding + 小语料写入隔离 DB |
| Recall smoke | 金标 query → 期望 `source_id` 出现在 top-k |
| Prefetch smoke | 模拟浏览印刷版后缓存命中 |

---

## 9. 静态原型测试（补充）

| 对象 | 方式 | 目的 |
| --- | --- | --- |
| `specs/ui-mockup/*.html` | Playwright `file://` 或 `npx serve` | 链接可达、关键选择器存在、语言钮不改写正文（mock 约定） |
| 成功流 `07?flow=` | 打开三变体 | CTA 文案/顺序与 ui-guideline 一致 |

原型测 **不** 计入「真实集成 Agent/RAG」覆盖率。

---

## 10. 覆盖率与 DoD

| 范围 | 目标 |
| --- | --- |
| 变更的关键业务路径 | **100%** 行/分支（可测代码） |
| 可测模块整体 | **≥ 80%** |
| Agent finish schema / 错误映射 | 契约测全覆盖 |
| RAG retriever 降级分支 | 必测 |

功能 DoD 另见项目 `dod` 规则与 `common-test-strategy` 质量清单；AI 功能须同时满足 §6–§8 相关勾选。  
**MVP 期终：** 另满足 [`mvp-plan.md`](./mvp-plan.md) §0——真实 LLM/API/Agent/RAG 闭环验收；CI fixture 通过 **不能** 单独作为闭环完成证据。

---

## 11. 反模式

| 反模式 | 正确做法 |
| --- | --- |
| 用 stub/mock 宣称 MVP 功能闭环完成 | 闭环验收打真实 LLM/API/Agent/RAG（§0） |
| PR 必打真实 LLM，模型一漂就红 | CI stub；闭环/Live 独立 job |
| 只写 E2E 覆盖估价 | 契约 + harness 单测为主；闭环另跑 Live |
| Mock 掉 schema 校验「永远成功」 | 校验逻辑真实执行 |
| 用生产语料/用户图打 CI | fixture 包 |
| 断言英文硬编码 UI 为唯一真相 | role / testid / i18n key |
| RAG 空结果当测试失败 | 空结果是合法降级，另测「假引用」 |

---

## 12. 文档维护

- 新增 Agent task / RAG 契约 → 同步 [`agent-ac.md`](./agent/agent-ac.md) / [`rag-ac.md`](./rag/rag-ac.md) **与** 本文件 §7 / §8 映射表。
- 削弱公共基线须 **用户明确批准**；本文件只许加严。

---

## 13. 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-09 | M09：§7.2 扩 `suggest_condition`/`valuate` 行；新增 M09 分层表；§7.6 充实 Condition smoke（`smoke:m09` + `condition-gold.json` + 邻档容差）；§7.7 补 Live 映射 |
| 2026-08-09 | §7.5.1：登记 `test-cards/` 14 张实拍卡图（Live/手工；非默认 CI） |
| 2026-08-10 | AGT-COND-002：§7.6 新增 `smoke:grading`（`test-cards/exemplars/` `origin=grading` 10 张真图 leave-one-out）；§7.7 补 AGT-COND-002 映射 |
| 2026-08-10 | train-by-exemplars：`smoke:m09` 重指向 50 held-out（10/档，`exemplars-split.json`，跨档泛化闸门），无 split 时回退 `condition-gold.json` 14 张（LP/NM 单调）；§7.6 新增 `smoke:exemplars`（150 tuning 池 leave-one-out，tuning 信号非闸门）；§7.2/M09 分层表同步 |
| 2026-08-10 | §7.7 映射 **AGT-QUAL-001**（非功能 train-by-exemplars） |
| 2026-08-09 | §0 对齐十期 MVP：闭环按路径依赖必真 |
| 2026-08-09 | 增加 §0：MVP 功能闭环验收与 CI fixture 硬性分离 |
| 2026-08-09 | 对齐 ADR-006：三服务分测包与 HTTP stub 契约 |
| 2026-08-09 | 初版：扩展 common-test-strategy；WebApp 金字塔；独立 Agent / RAG 自动化策略；CI fixture-only + opt-in Live |
