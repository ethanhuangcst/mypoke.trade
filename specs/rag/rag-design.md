# Poke-RAG — 技术设计

**状态：** 2026-08-10（M06 最小集已交付；M11 RAG-CORP-002 补全 §4）  
**需求：** [`requirement.md`](../requirement.md)「Poke-RAG」  
**架构：** [`architecture.md`](../architecture.md) §4.5；[`ADR-006`](../adr/ADR-006-three-independent-services.md)  
**调研：** [`knowledge/rag/poke-rag-source-research.md`](../knowledge/rag/poke-rag-source-research.md)  
**故事：** [`story-mapping.md`](../story-mapping.md) 模块 RAG / `AGT-RAG-001`

---

## 1. 概述

`poke-rag` 是 MyPoke.trade 的 **独立 RAG 服务**（进程 / 容器）：知识层采用 **Corpus** 框架——仓库 `knowledge/corpus/{topic}` 为 Git 真相源；离线把策展后的 Pokémon TCG 领域文本 **切块、嵌入、索引**；在线提供 **retrieve / prefetch** HTTP API。调用方为 **Agent 服务（C3）** 与 **WebApp（异步 prefetch）**——**不**嵌入 Next.js 或 Agent 进程。对外架构说明见产品页 `/[locale]/readme`。

```text
┌─────────────────────────────────────────────────────────────┐
│ Service 3 · poke-rag                                         │
│ 离线：Corpus → 切块 → Embedding → pgvector（RAG DB）         │
│ 在线：retrieve · prefetch · 短 TTL 缓存                        │
└─────────────────────────────────────────────────────────────┘
          ▲ HTTP                              ▲ HTTP
   Service 2 · Agent (C3)              Service 1 · WebApp (prefetch)
```

**设计原则**

- **服务独立（ADR-006）** — 独立发布、密钥与扩缩；向量库与 App 用户库逻辑分离
- **Corpus 框架** — 版本化 Markdown（topics：condition / valuation / variant / auth）；ingest 离线，Agent 仅 HTTP 取 top-k
- **离线 ingest，在线 retrieve** — 不在用户请求路径上爬网或现建索引
- **与 TCGdex 分工** — 结构化卡数据与 USD 走 Web/Agent 的 MCP；RAG 只存 **语境知识**
- **可追溯** — 每条 chunk 绑定 `source_id`；调用方不得将片段表述为官方事实
- **可降级** — 失败/超时/空结果不阻断 Web 详情与副本保存
- **闭环须真实** — MVP 期终验收禁止用固定空响应 / mock embedding 冒充 RAG 已接通（[`mvp-plan.md`](../mvp-plan.md) §0）；CI 契约测除外

---

## 2. 在系统中的位置

| 能力 | 模块 | Poke-RAG 角色 |
| --- | --- | --- |
| C2 | TCGdex MCP（Web / Agent） | 印刷版与 USD；**不**经 RAG |
| C3 | **poke-rag HTTP** `/v1/retrieve` | 返回 top-k 知识片段 |
| C4 | Agent · 多模态 LLM | 可附带 C3 品相/瑕疵语境 |
| C5 | Agent · LLM + C2 + C3 | 估价主消费者 |
| C6 | Agent · 翻译 | 可翻译 RAG 片段（保留数字/码/URL） |

Agent 输出必须标注信息类型：**MCP 市价** / **RAG 摘录** / **LLM 推断**。

---

## 3. 知识域（语料分类）

语料目录与 metadata `topics[]` 使用下列分类（可多选）：

| topic | 说明 | 典型用途 |
| --- | --- | --- |
| `condition.standard` | NM/LP/MP/HP/DMG 及 marketplace conditioning 定义 | C4/C5 |
| `condition.defects` | 白边、centering、print line、水损等对档位的影响 | C4/C5 |
| `condition.psa-bridge` | Raw 五档 vs PSA/CGC 10 点尺度、最低项定档 | C5 |
| `condition.regional-ja` | 日本店 S/A/B/C、美品/並品 与 TCGPlayer 五档映射 | C5（目录印刷池码为 `ja`；retrieve 上下文可传 `printLang=ja`） |
| `pricing.semantics` | Market Price、Listed Median、成交 vs 挂牌、按品相分价 | C5 |
| `pricing.liquidity` | 低成交量、更新滞后、波动率 | C5 置信度 |
| `variant.rarity` | 稀有度符号、Secret Rare、SV 新稀有度 | 消歧、检索 filter |
| `variant.finish` | Holo、Reverse Holo、1st Edition | 消歧 |
| `auth.counterfeit` | 透光、黑芯层、尺寸、假 slab | 高价值卡风险语境 |
| `valuation.disclaimer` | 非官方、非店铺估值 | C5 强制注入 |
| `self.authored` | 团队自写摘要/映射表 | 全 topic |

---

## 4. 知识源清单

以下为 **允许纳入离线语料** 的来源类型与代表 URL。入库时须 **摘录或改写为摘要**（非整站镜像），并记录 `source_id` 与许可说明。

**交付节奏：** M06 仅落地最小 `self-*` 子集；**M11 · RAG-CORP-002** 须补全本节 §4.1–4.4 全部约定 `source_id` 并重建索引（[`mvp-plan.md`](../mvp-plan.md) · [`rag-ac.md`](./rag-ac.md)）。公开 Help 以经审核短摘录 + 链接入库；冲突时以自写映射与免责为准。

### 4.1 品相与 conditioning

| source_id（建议前缀） | 来源 | URL | 入库内容 |
| --- | --- | --- | --- |
| `tcgplayer-conditioning-guide` | TCGplayer Card Conditioning Standards（PDF） | https://mktg-assets.tcgplayer.com/web/seller/guides/Card-Conditioning-Standards.pdf | NM–Damaged 定义、瑕疵类型、点数上限；与产品五档对齐 |
| `tcgplayer-conditioning-pr` | TCGplayer 品相标准发布说明 | https://www.prnewswire.com/news-releases/tcgplayer-unveils-industry-leading-card-conditioning-standard-301491073.html | 标准背景、认证语境 |
| `psa-grading-standards` | PSA Grading Standards | https://www.psacard.com/gradingstandards | Centering、四角/边/表面、Gem Mint 10 |
| `psa-grade-explanation` | PSA Grade Explanation | https://support.psacard.com/s/article/grade-explanation | 最低项定档、非平均 |
| `psa-grader-notes` | PSA Grader Notes 说明 | https://www.psacard.com/articles/articleview/11063/grader-notes-for-greater-clarity | 缺陷分类示例 |
| `cardmarket-card-condition` | Cardmarket Card Condition | https://help.cardmarket.com/CardCondition | Mint–Poor 7 档、与 US 尺度对照 |
| `cardmarket-incorrect-grade` | Cardmarket Incorrect Card Grade | https://help.cardmarket.com/en/incorrect-card-grade | 差一档补偿、主观性 |
| `cardmarket-seller-guide` | Cardmarket Seller Guide（grading 节） | https://help.cardmarket.com/en/SellerGuide | 保守 grading、纠纷处理 |
| `eyevo-jp-condition-guide` | Eyevo 日文状态指南 | https://eyevotcg.com/jp/blog/pokemon-card-condition-guide/ | NM–Damaged、PSA 对照（二次来源，需交叉验证） |
| `ka-nabell-jp-conditions` | カーナベル S/A/B/C | https://www.ka-nabell.com/ec/sell/pokemon/conditions | 日本店尺度、伤型样例 |
| `grand-my-jp-handling` | カードショップグラン 状态说明 | https://www.grand-my.jp/user_data/handling | S–D 档、多言語版注意 |
| `shiraishi-jp-buyback` | 白石買取 伤型减额 | https://shiraishi-co.info/column/pokeka-scratch/ | 伤型与减额语境（参考，非公式） |
| `self-tcgplayer-five-grade-map` | **自写** | `knowledge/corpus/condition/` | 产品 NM/LP/MP/HP/DMG ↔ TCGplayer 一一映射 |
| `self-raw-vs-psa` | **自写** | `knowledge/corpus/condition/` | Raw NM 与 PSA 7–10 常见关系 |
| `self-grading-subjectivity` | **自写** | `knowledge/corpus/condition/` | 边界卡、overgrade 说明 |

### 4.2 价格语义与估价语境

| source_id | 来源 | URL | 入库内容 |
| --- | --- | --- | --- |
| `tcgplayer-market-price-help` | TCGplayer Market Price | https://help.tcgplayer.com/hc/en-us/articles/213588017-TCGplayer-Market-Price | 成交加权、非挂牌 |
| `tcgplayer-price-points-help` | TCGplayer 价格点说明 | https://help.tcgplayer.com/hc/en-us/articles/222376867-What-do-the-different-price-points-on-TCGplayer-com-mean | Market / Listed Median / Volatility |
| `invelocity-market-price-explained` | InVelocity 解读文 | https://invelocity.app/blog/tcgplayer-market-price-explained | 时间衰减、outlier（标注为第三方解读） |
| `pokemonpricing-market-price-limits` | pokemonpricing.com | https://pokemonpricing.com/what-tcgplayer-market-price-does-and-does-not-tell-you/ | 低流动性、更新频率 |
| `self-market-vs-listing` | **自写** | `knowledge/corpus/valuation/` | 挂牌 vs 成交价 |
| `self-condition-price-independence` | **自写** | `knowledge/corpus/valuation/` | 同卡不同品相独立市价 |
| `self-valuation-disclaimer` | **自写** | `knowledge/corpus/valuation/` | 非官方估值免责 |

### 4.3 变体、稀有度与印刷

| source_id | 来源 | URL | 入库内容 |
| --- | --- | --- | --- |
| `tcgplayer-rarity-help` | TCGplayer 稀有度 Help | https://help.tcgplayer.com/hc/en-us/articles/360025636074 | 符号、Holo、Reverse Holo、Secret |
| `pokemon-sv-rarity-news` | Pokémon.com SV 稀有度 | https://www.pokemon.com/uk/pokemon-news/pokemon-tcg-scarlet-and-violet-revamps-pokemon-tcg-card-aesthetic | Double Rare / IR / SIR / Hyper Rare |
| `pokemon-tcg-database-help` | Pokémon Support 卡库 | https://support.pokemon.com/hc/en-us/articles/360001025274-How-do-I-use-the-Trading-Card-Game-database | 稀有度搜索字段说明 |
| `bulbapedia-holofoil` | Bulbapedia Holofoil | https://bulbapedia.bulbagarden.net/wiki/Holofoil | Holo、Reverse Holo、1st Edition 历史 |
| `cardmarket-pokemon-listing` | Cardmarket Pokémon 上架 | https://help.cardmarket.com/en/finding-and-listing-pokemon-cards | Reverse Holo 非稀有度、1st Ed 识别 |
| `pokemon-carddex-pdf` | Pokémon CardDex PDF（老系列） | https://assets.pokemon.com/assets/cms/pdf/tcg/carddex/ | 老版稀有度字母（按系列 tag） |
| `bindercollection-rarities-guide` | BinderCollection 稀有度说明 | https://www.bindercollection.com/guides/rarities | Normal vs Reverse Holo 槽位 |

### 4.4 真伪与交易风险

| source_id | 来源 | URL | 入库内容 |
| --- | --- | --- | --- |
| `pokemon-support-counterfeit` | Pokémon Support 防伪 | https://support.pokemon.com/hc/en-us/articles/360002068953 | 透光测试、包装与价格异常 |
| `beckett-spot-fake` | Beckett 假卡识别 | https://www.beckett.com/news/how-to-spot-a-fake-pokemon-card/ | 背图、黑芯层、尺寸 63×88mm |
| `psa-cert-verification` | PSA Cert 验证 | https://www.psacard.com/cert | 真号假壳、图像比对（/slab 语境） |
| `self-auth-checklist` | **自写** | `knowledge/corpus/auth/` | 浓缩 checklist |

### 4.5 明确不纳入 RAG 的数据

| 数据 | 原因 | 替代 |
| --- | --- | --- |
| TCGdex / Pokémon API 全量卡表 | 结构化 C2 | TCGdex MCP |
| TCGplayer / Cardmarket **实时 API 牌价** | 数值 C2、须带 `fetched_at` | MCP + 缓存 |
| eBay / 社交媒体 / Discord 实时流 | 噪声、版权、不可溯源 | 若需则离线摘要后人工审核 |
| 用户上传照片 | 个案 | C4 多模态 |
| 请求触发的 Google/Bing 全网搜索 | 架构反模式 | 离线 ingest |

---

## 5. 知识获取方式

### 5.1 离线 ingest（语料入库）

所有 **新 knowledge** 进入系统只通过离线流水线，不在用户请求中执行。

```mermaid
flowchart LR
  A[选定来源] --> B[人工摘录/自写 MD]
  B --> C[Frontmatter 元数据]
  C --> D[Git PR review]
  D --> E[build-rag-index 脚本]
  E --> F[pgvector]
```

| 步骤 | 说明 |
| --- | --- |
| **策展** | 维护者从 §4 来源摘录或撰写摘要；第三方全文须符合许可（Bulbapedia CC BY-NC-SA 等仅摘录+归因） |
| **落盘** | 写入仓库 `knowledge/corpus/{topic}/`（见 §6） |
| **元数据** | 每文件 YAML frontmatter（见 §7） |
| **审查** | PR 检查：来源、topic、是否与 TCGdex 重复、免责措辞 |
| **切块** | 按标题 / ~512 token 滑动窗口；保留 frontmatter 到 chunk metadata |
| **嵌入** | DashScope embedding（与 [`architecture.md`](../architecture.md) §4.5 一致） |
| **索引** | PostgreSQL `pgvector`；记录 `corpus_version`、`embedded_at` |
| **发布** | CI 或运维任务：`make rag-index`（实现期定义）；失败则保留上一版索引 |

**半自动辅助（可选，仍离线）**

- 脚本拉取 **固定 URL** 的 Help/PDF **到 staging**，人工 diff 后合入 corpus — **不是**对用户浏览的卡动态爬网
- 未来可增：定时 job 对比 Help Center 页面 hash，生成「待更新」工单

### 5.2 在线检索（read path）

| 触发点 | 模式 | 超时 | 失败行为 |
| --- | --- | --- | --- |
| 用户打开 **官方卡片** / Web `GET /api/cards/:tcgdexId` | WebApp **异步 HTTP** 调 RAG `prefetch` | 不阻塞详情；内部 ≤3s | 静默；无缓存 |
| **估价** `POST .../valuate` | **同步** C3；先查 prefetch 缓存 | 与 Agent 编排共享 ≤20s 目标 | 降级：仅 C2+LLM；标记 `rag_unavailable` |
| **缺挂牌市价估算** `estimate_listing`（M11） | **同步** C3（Agent 内）；可复用同卡 prefetch 缓存 | 与 Agent ≤20s 目标 | 降级：仅 LLM；标记 `rag_unavailable`；结果仍 `price_source=ai` |
| 运维 / 重建后 smoke | 同步 | — | 告警 |

**Prefetch 流程**

```text
GET /api/cards/:id  → 返回 TCGdex  payload（C2，同步）
                   → enqueue rag_prefetch(card_id, context)
rag_prefetch       → 构造 query（§8）
                   → top-k 检索 或 读 corpus 标签精确匹配
                   → SET rag:cache:{card_id}:{ctx_hash} TTL=24h
```

用户若在 24h 内发起估价且缓存命中，C3 跳过向量检索，直接注入缓存片段（仍带 `source_id`）。

### 5.3 检索 query 构造

输入来自 C2 与用户上下文：

```text
query_text =
  card_name + set_name + rarity + finish_hints
  + condition_code (NM|LP|...)
  + print_lang (en|jp)
  + optional: "valuation" | "listing_estimate" | "condition" | "variant"
```

**混合检索（实现建议）**

- **Dense：** pgvector cosine，top 20
- **Sparse（可选）：** PostgreSQL `tsvector` / BM25 on `topics`、`tcgdex_set_tags`
- **Filter：** `topics` overlap、`print_lang` match or `any`
- **Rerank（可选）：** cross-encoder 或 LLM 取 top 3–8

空结果：返回 `[]`；C5 继续，Agent prompt 声明「无 RAG 上下文」。

---

## 6. 仓库目录布局

```text
knowledge/
  corpus/                    # Poke-RAG 语料（Git 真相源）
    condition/
    valuation/
    variant/
    auth/
    _schema.md               # frontmatter 说明
  README.md
specs/rag/
  rag-design.md              # 本文
scripts/
  rag/                       # 实现期
    build-index.ts
    verify-corpus.ts
```

与 `specs/knowledge/`（调研笔记、UI 知识）分离：**corpus 是可索引产品语料**；`specs/knowledge/` 是设计与探针，默认 **不** 自动进索引（除非显式引用）。

---

## 7. 语料与 chunk 元数据

### 7.1 文件 frontmatter（YAML）

```yaml
---
source_id: tcgplayer-conditioning-guide
source_url: https://mktg-assets.tcgplayer.com/web/seller/guides/Card-Conditioning-Standards.pdf
source_type: official-third-party   # official | marketplace | wiki | self | blog
locale: en
topics: [condition.standard, condition.defects]
print_langs: [en]                   # 适用印刷语言码：en|zh-tw|ja|[any]；与目录 printLang 对齐
tcgdex_set_tags: []                 # 可选：base1, sv1, … 空=全系列
ingested_at: 2026-08-09
corpus_version: 1
license_note: "Excerpt; TCGplayer seller guide; non-official valuation"
---
```

### 7.2 Chunk 表（PostgreSQL 草案）

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | chunk PK |
| `source_id` | text | 溯源 |
| `corpus_version` | int | 与 ingest 批次一致 |
| `content` | text | 切块正文 |
| `embedding` | vector | pgvector |
| `topics` | text[] | GIN 索引 |
| `print_langs` | text[] | |
| `tcgdex_set_tags` | text[] | |
| `locale` | text | 源语言 |

---

## 8. 运行时组件（均属 Service 3）

| 组件 | 职责 |
| --- | --- |
| **HTTP API** | `POST /v1/retrieve`、`POST /v1/prefetch`（仅服务凭证） |
| **Retriever** | top-k + 缓存读写 |
| **build-index job** | 全量/增量重嵌（可同仓库独立进程） |
| **RAG DB** | pgvector chunks；与 App DB 分离 |

WebApp / Agent **只** 作为 HTTP 客户端，不内嵌 Retriever。

**缓存键**

```text
rag:cache:{tcgdex_card_id}:{condition_code}:{purpose}
  purpose ∈ valuation | condition | variant
```

**配置（环境变量，实现期 · RAG 服务）**

| 变量 | 说明 |
| --- | --- |
| `RAG_TOP_K` | 默认 6 |
| `RAG_PREFETCH_TTL_SEC` | 默认 86400 |
| `RAG_RETRIEVE_TIMEOUT_MS` | 同步检索上限，建议 2000 |
| `RAG_CORPUS_VERSION` | 当前索引版本，部署时注入 |
| `DATABASE_URL`（rag） | RAG 向量库连接；**非** App 用户库 |
| `QWEN_*` / embedding | 仅 RAG 服务持有 embedding 密钥 |

---

## 9. 与 Agent（C3）的契约

**输入 `RagRetrieveRequest`**

```typescript
{
  tcgdexCardId: string;
  conditionCode?: "NM" | "LP" | "MP" | "HP" | "DMG";
  printLang?: string;
  purpose: "valuation" | "condition" | "variant";
  uiLocale?: "zh-CN" | "ja" | "en";
}
```

**输出 `RagRetrieveResponse`**

```typescript
{
  chunks: Array<{
    sourceId: string;
    excerpt: string;       // 注入 prompt 的正文
    sourceUrl?: string;
    topics: string[];
  }>;
  corpusVersion: number;
  cacheHit: boolean;
}
```

C6：若 `uiLocale !== chunk.locale`，**Agent 服务**可在注入前调翻译 task（或内联短译）；数字、品相码、URL 不得改写。

---

## 10. 失败、降级与观测

| 场景 | 行为 |
| --- | --- |
| 向量索引不可用 | C3 返回空；C5 继续；日志 `rag.index_down` |
| 检索超时 | 同左；metric `rag.retrieve_timeout` |
| 空 top-k | 正常；Agent 不得编造「根据知识库…」 |
| prefetch 失败 | 不影响 HTTP 200；无缓存 |
| 语料版本漂移 | 部署时 bump `RAG_CORPUS_VERSION`；旧缓存自然 TTL 过期 |

日志须记录：`corpus_version`、`source_ids[]`、latency；**不**记录完整 embedding。

---

## 11. 许可与策展规则

- **官方 Pokémon Support / pokemon.com**：短摘录 + 链接；不声称官方合作
- **TCGplayer / Cardmarket Help**：摘录；市价 **数值** 仍来自 MCP
- **Bulbapedia**：遵守 CC BY-NC-SA；摘录长度控制；`license_note` 必填
- **Blog / 买取店**：标 `source_type: blog`；系数类内容加「参考非规则」前缀
- **自写 `self-*`**：优先用于映射表与免责，减少版权风险

---

## 12. Ingest 与检索边界

- 用户请求路径 **不得** 触发实时全网爬虫或 per-card 动态 ingest（仅离线 `knowledge/corpus/` → `rag:index`）
- MVP 用独立 poke-rag + pgvector（不嵌入 WebApp/Agent 同进程，ADR-006）
- 不使用 RAG 替代 TCGdex 做卡名/编号解析
- §4 语料清单的 **产品闭环交付** 归属 **M11 · RAG-CORP-002**（见 [`mvp-plan.md`](../mvp-plan.md)）

---

## 13. 相关文档

| 文档 | 关系 |
| --- | --- |
| [`requirement.md`](../requirement.md) | 业务需求 |
| [`architecture.md`](../architecture.md) §4.5 | 架构摘要 |
| [`story-mapping.md`](../story-mapping.md) | RAG-CORP-001/002 · IDX · RET |
| [`mvp-plan.md`](../mvp-plan.md) | M06 最小语料 · M11 RAG-CORP-002 补全 |
| [`knowledge/tcgdex-i18n-probe.md`](../knowledge/tcgdex-i18n-probe.md) | 为何不拿 TCGdex `{lang}` 当 RAG |
| [`knowledge/rag/poke-rag-source-research.md`](../knowledge/rag/poke-rag-source-research.md) | 知识源调研与 RAG 分工（本文前身） |
| [`knowledge/ui/catalog-filter-chips.md`](../knowledge/ui/catalog-filter-chips.md) | 印刷语言 vs UI locale |
| [`rag-ac.md`](./rag-ac.md) | Gherkin 验收标准 |
| [`../test-strategy.md`](../test-strategy.md) §8 | RAG 自动化测试策略 |
| [`../adr/ADR-006-three-independent-services.md`](../adr/ADR-006-three-independent-services.md) | 三服务边界 |

---

## 14. 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-09 | 明确为独立 Service 3（ADR-006）；与 Web/Agent HTTP 边界 |
| 2026-08-09 | 初版：知识源清单、离线 ingest + 在线 prefetch、pgvector、Agent 契约 |
