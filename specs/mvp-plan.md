# MyPoke.trade — 三期 MVP 实现规划

**状态：** 2026-08-09 重规划  
**依据：** [`ADR-006`](./adr/ADR-006-three-independent-services.md)（WebApp · Agent · RAG 三独立服务）· [`architecture.md`](./architecture.md) · [`story-mapping.md`](./story-mapping.md) · [`test-strategy.md`](./test-strategy.md)

本文件定义 **三期各交付什么、各服务在该期的形态、明确不做**。故事级清单与 AC 仍以 story-mapping / `*-ac.md` 为准；批次列与本文冲突时 **以本文为准并回写 story-mapping**。

---

## 0. 规划原则

1. **每期可演示闭环** — 结束时有真实用户路径，不依赖「下期才补的壳」。
2. **三服务边界从 M1 起成立** — 即使 Agent/RAG 仅 health + 契约 stub，也不得把 harness/检索写进 Next 永久同进程。
3. **先 Web 收藏，再 Agent 辅助，再 RAG 增智** — 降低并行风险；M2 估价允许 `rag.unavailable` 降级。
4. **真实 TCGdex + App PostgreSQL** — 全期；不造假牌价当 AI 估值。
5. **CI 默认 fixture** — Live LLM/Embedding 为 opt-in（test-strategy）。

```text
M1  Web 收藏闭环          Agent/RAG = 进程壳 + 健康检查（调用方降级）
M2  生命周期 + Agent 接通  Agent = 真实 task；RAG = 空检索降级即可
M3  RAG 知识层 + 估价增智  RAG = 语料/索引/retrieve/prefetch；估价注入 C3
```

---

## 1. MVP-1 — Web 收藏闭环

### 1.1 一句话

访客能查卡；登录后能把印刷版收进 **已有 / 想要**，并在卡册里看到清单（官方价合计）。

### 1.2 闭环演示

```text
官方全集 / 文字搜索 → 官方卡片 → 登录回流
  → 已有（手选品相 · 保存 · 烟花 · 返回详情）
  → 想要（烟花 · 查看想要的卡）
  → 我的卡册 / 想要列表
```

### 1.3 各服务交付

| 服务 | M1 形态 | 完成定义 |
| --- | --- | --- |
| **mypoke-web** | 完整产品面 | 下表 Web 故事可用；真实 TCGdex；App DB |
| **poketrade-agent** | 独立进程骨架 | `GET /health`；Task API 可返回 **501/503 或明确 stub**；Web 客户端超时降级，不拖垮浏览 |
| **poke-rag** | 独立进程骨架 | `GET /health`；`retrieve` 可固定空结果；Web prefetch 失败静默 |

`make up`：Postgres + **三进程**（Agent/RAG 可为最小 HTTP）。

### 1.4 范围内故事（Web）

| ID | 摘要 |
| --- | --- |
| APP-I18N-001 | 三语 UI 壳；页头语言三钮（卡片正文可仍为英文） |
| APP-NAV-001…004 | 导航、访客浏览、登录回流 |
| APP-ACCT-001/002 | 注册、登录/登出 |
| APP-CAT-001 | 全集网格、筛选芯片、分段加载、USD |
| APP-SRCH-001 | 文字搜索 + 筛选 |
| APP-PRNT-001/002 | 官方卡片信息与已有/有过/想要入口（有过可进占位或简页，完整流 M2） |
| APP-OWN-001 | 加入已有：**手选品相**、保存、烟花（主返回详情 / 次去卡册）；**自定义图上传可延期 M2** |
| APP-COND-001 | 品相五档 UI |
| APP-WANT-001/002 | 想要加入 + 列表（官方价合计） |
| APP-BIND-001 | 已拥有列表；总价值 = **官方价合计或「暂无估值」**，禁止伪 AI 估值 |

### 1.5 明确不做（M1）

- 真实 LLM / Embedding / 以图搜卡 / AI 建议品相 / AI 估价 / Agent 翻译
- 有过完整原因流、角标、系列页、密码重置（→ M2）
- RAG 语料与建索引（→ M3）

### 1.6 工程里程碑（建议顺序）

1. Monorepo：`apps/web` · `apps/agent` · `apps/rag` 目录与健康检查  
2. App DB schema + Auth + TCGdex 目录/搜索/官方卡片  
3. 已有 / 想要 / 卡册 + 烟花三流（已有/想要）  
4. i18n 壳 + 筛选芯片  
5. Web→Agent/RAG 客户端 + 降级路径单测  

---

## 2. MVP-2 — 副本生命周期 + Agent 服务接通

### 2.1 一句话

补齐 **有过** 与卡册细节；**独立 Agent 服务** 承担以图搜卡、建议品相、估价（市价锚点）、卡片翻译；RAG 仍可空降级。

### 2.2 闭环演示

```text
A. 想要 → 已有（到手移除想要）→ 不再拥有 → 有过 Tab → 重新拥有 / 再次想要
B. 上传卡图 → Agent image_search → 消歧 → 官方卡片
C. 已有上传照片 → Agent 建议品相（可改）→ Agent 估价（可无 RAG）→ 可失败重试 / 无估值保存
D. 切换 ja/zh-CN → 官方卡片正文经 Agent translate（失败回退英文）
```

### 2.3 各服务交付

| 服务 | M2 形态 | 完成定义 |
| --- | --- | --- |
| **mypoke-web** | 生命周期 + Agent/RAG 客户端实装 | 下表 Web 故事；调用真实 Agent HTTP；RAG 调用允许空/失败 |
| **poketrade-agent** | 生产向 harness | `image_search` · `suggest_condition` · `valuate` · `translate`；DashScope + TCGdex MCP；C3 调 RAG 得空也须合法降级 |
| **poke-rag** | 契约完备的空检索 | `retrieve` / `prefetch` 稳定返回空 top-k + `corpus_version`；满足降级 AC（RAG-RET-002 行为） |

### 2.4 范围内故事

**Web**

| ID | 摘要 |
| --- | --- |
| APP-ACCT-003 | 密码重置 |
| APP-CAT-002 | 已有/有过/想要角标 |
| APP-SRCH-002 | 以图搜卡 UI + 消歧 |
| APP-SET-001 | 系列总览 |
| APP-PREV-001…004 | 有过加入/列表/详情/再操作 |
| APP-BIND-002 | 我的卡片编辑 |
| APP-WANT-003 | 不再想要；到手移除想要 |
| APP-OWN-001（补） | 自定义图上传/替换/恢复官方图 |
| APP-OWN-003/004 | 估价展示；上传后 AI 建议品相 |
| APP-VAL-001 | 软等待 / 失败重试 / 无估值保存 |
| APP-PRNT-003 | TCGdex en → Agent 译 UI locale |
| APP-DQ-001 · APP-PERF-001 | 数据质量与性能体验 |

**Agent**

| ID | 摘要 |
| --- | --- |
| AGT-PRMPT-001 | 版本化 prompts |
| AGT-VISION-001 · AGT-MCP-001 | C1 + C2（搜卡与估价锚点） |
| AGT-COND-001 | C4 建议品相 |
| AGT-VAL-001/002/003/004 | C5 估价（允许 `rag.unavailable`）与合规 |
| AGT-TR-001 | C6 翻译 |

**RAG**

| ID | 摘要 |
| --- | --- |
| RAG-RET-002（行为） | 空检索 / 超时不拖垮 Agent 与 Web 详情 |

### 2.5 明确不做（M2）

- 生产级语料库、embedding 建索引、prefetch 热缓存（→ M3）
- 卡册总价值强制改为「AI 估值合计」（M2 可继续官方价或「有估值则加总、否则占位」；**完整估值合计 → M3**）
- Agent 异步队列（仅当 P95 证据不足时不做）

### 2.6 工程里程碑（建议顺序）

1. Agent：Task API + harness + prompts + stub LLM 契约测  
2. `image_search` 端到端（Live opt-in + CI stub）  
3. `suggest_condition` / `valuate`（MCP 锚；RAG 空）+ Web UX  
4. `translate` + 官方卡片  
5. 有过 / 角标 / 系列 / 密码重置 / DQ·PERF  

---

## 3. MVP-3 — RAG 知识层 + 估价增智

### 3.1 一句话

**独立 RAG 服务** 上线语料与索引；浏览可 prefetch；估价/品相语境注入真实 C3；卡册总价值以估值为准（缺项不计）。

### 3.2 闭环演示

```text
维护语料 → build-index → Agent valuate 引用 source_id 片段
打开官方卡片 → Web 异步 prefetch（不阻塞）
已有估价 → sources.mcp + sources.rag + llm 可区分
卡册总价值 = 各副本估值之和（无估值不计）
```

### 3.3 各服务交付

| 服务 | M3 形态 | 完成定义 |
| --- | --- | --- |
| **mypoke-web** | prefetch 客户端 + 估值合计 | BIND-001 总价值规则切换；详情 prefetch 火忘 |
| **poketrade-agent** | C3 实装 | AGT-RAG-001；估价/可选品相语境带片段；假引用禁止 |
| **poke-rag** | 完整知识服务 | CORP · IDX · RET-001 · RET-002；RAG DB；build-index |

### 3.4 范围内故事

| ID | 摘要 |
| --- | --- |
| RAG-CORP-001 | 版本化语料与元数据 |
| RAG-IDX-001 | 切块、嵌入、索引构建 |
| RAG-RET-001 | top-k + `source_id` |
| RAG-RET-002 | 巩固空/超时降级 |
| AGT-RAG-001 | Agent HTTP 注入片段 |
| APP-BIND-001（规则升级） | 总价值 = 估值合计 USD |

### 3.5 明确不做（M3）

- 自训模型、Feature Store、完整 Model Registry  
- 实时全网爬虫 ingest  
- 用户可见「知识库浏览器」  
- 交易/支付  

### 3.6 工程里程碑（建议顺序）

1. 金标 fixture 语料 + corpus lint CI  
2. build-index + retrieve 集成测（embedding stub → opt-in live）  
3. Agent C3 接合 + 估价来源标注  
4. Web prefetch  
5. 估值合计 + Live eval 烟测（opt-in）  

---

## 4. 跨期依赖（简图）

```mermaid
flowchart LR
  M1[M1 Web 收藏]
  M2[M2 生命周期 + Agent]
  M3[M3 RAG 增智]
  M1 --> M2
  M2 --> M3
  subgraph always [全程]
    TCG[TCGdex]
    DB[(App PostgreSQL)]
    TOPO[三进程拓扑]
  end
  M1 --- TOPO
  M2 --- AgentSvc[Agent 真实 task]
  M3 --- RagSvc[RAG 真实索引]
```

| 依赖 | 说明 |
| --- | --- |
| M2 → M1 | 需稳定官方卡片、已有编辑壳、登录回流 |
| M3 → M2 | 需 Agent `valuate` / 错误码与 Web 估价 UX 已通 |
| Agent → RAG | M2 允许空；M3 要求 RET-001 可用 |

---

## 5. 测试与 DoD（按期）

| 期 | 测试重点（见 test-strategy） |
| --- | --- |
| M1 | Web 单测/集成/E2E 收藏闭环；Agent/RAG health 契约；客户端降级 |
| M2 | Agent harness stub 测 + opt-in Live；Web E2E 以图/品相/估价（stub Agent 亦可） |
| M3 | RAG corpus lint、索引 fixture、retrieve；Agent C3 接合；opt-in 召回 |

每期结束前：对应 `*-ac.md` 场景可演示；`make up` 三服务齐；无浏览器直连 Agent/RAG。

---

## 6. 与旧批次对照

| 旧约定 | 新约定 |
| --- | --- |
| M1 收藏 / M2 生命周期无 Agent / M3 全 AI+RAG | **M1 同为收藏**，但强制三服务壳 |
| M2「仍不接真实 Agent」 | **M2 接通 Agent**（以图、品相、估价、翻译） |
| M3 一次上 Agent+RAG | **M3 专注 RAG + 估价增智**；Agent 主干已在 M2 |

---

## 7. 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-09 | 按 ADR-006 重规划三期：M1 Web+壳 · M2 Agent · M3 RAG |
