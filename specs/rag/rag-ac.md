# Poke-RAG — 验收标准（AC）

**格式：** Gherkin  
**设计：** [`rag-design.md`](./rag-design.md)  
**需求：** [`requirement.md`](../requirement.md)「Poke-RAG」  
**调研：** [`knowledge/rag/poke-rag-source-research.md`](../knowledge/rag/poke-rag-source-research.md)

RAG AC 覆盖 **独立 poke-rag 服务** 的语料、索引、检索与调用边界（[`ADR-006`](../adr/ADR-006-three-independent-services.md)）；WebApp UX 见 [`app/app-ac.md`](../app/app-ac.md)；Agent 见 [`agent/agent-ac.md`](../agent/agent-ac.md)。

---

## 索引

| ID | 模块 |
| --- | --- |
| RAG-CORP-001 | 版本化语料（M06 最小集） |
| RAG-CORP-002 | 语料主题补全（M11 · rag-design §4） |
| RAG-IDX-001 | 嵌入与索引 |
| RAG-RET-001 | Top-k 检索 |
| RAG-RET-002 | 空结果与降级 |
| AGT-RAG-001 | Agent 工具 `poke_rag_retrieve` |

---

## 通用规则

```gherkin
Background:
  Given poke-rag runs as an independent service process separate from WebApp and poketrade-agent
  And new knowledge enters only through offline ingest into knowledge/corpus/
  And each chunk carries source_id and corpus_version metadata
  And live user requests never trigger web crawling or index creation
  And retrieval returns only material from the indexed corpus
  And TCGdex card tables and live price numbers are not stored as RAG chunks
  And browsers never call the RAG port directly
```

---

## RAG-CORP-001 — 版本化知识库内容

**As a** 知识维护者  
**I want to** 维护可控、可溯源的 Pokémon TCG 领域语料  
**So that** Agent 推理有可靠摘录且可验收  

```gherkin
Scenario: Corpus file includes required frontmatter
  Given a maintainer adds a document under knowledge/corpus/
  When the file is reviewed for ingest
  Then it contains source_id, topics, locale, ingested_at, and corpus_version
  And source_url or self-authored marker is present
  And license_note is present for third-party excerpts

Scenario: Allowed source types are documented
  Given the source catalog in rag-design section 4
  When a new excerpt is added from an external Help page or self-authored summary
  Then the source_id matches or extends that catalog
  And disallowed data types such as live TCGdex card rows are not added

Scenario: Japanese regional mapping uses dedicated topic
  Given corpus about Japanese shop grading scales
  When the document is indexed
  Then topics include condition.regional-ja
  And content describes mapping to TCGPlayer five-grade codes rather than replacing them
```

---

## RAG-CORP-002 — 语料主题补全（M11）

**As a** 知识维护者  
**I want to** 按 [`rag-design.md`](./rag-design.md) §4.1–4.4 落盘并索引全部约定 `source_id`  
**So that** `valuate` 与 `estimate_listing` 有完整主题覆盖，不留语料产品债  

**清单（闭环须齐）：**

| 主题目录 | 最低要求 |
| --- | --- |
| `condition/` | §4.1 全部 `self-*` 自写文件 + 至少一条经审核的公开品相摘要（或等价自写覆盖） |
| `valuation/` | §4.2 全部 `self-*` + 市价语义摘要（支撑挂牌 vs 成交、品相独立定价），足以服务 `estimate_listing` |
| `variant/`（或设计约定路径） | §4.3 稀有度 / holo / reverse 等至少一条可检索摘要 |
| `auth/` | §4.4 `self-auth-checklist` 必齐 |

```gherkin
Scenario: Catalog gaps from M06 are closed
  Given rag-design section 4 lists required source_ids
  When M11 corpus review runs
  Then every required self-* document exists under knowledge/corpus/
  And each file passes RAG-CORP-001 frontmatter rules
  And corpus_version is bumped for the M11 ingest batch

Scenario: Indexed retrieve covers listing and condition purposes
  Given npm run rag:index completed for the M11 corpus_version
  When retrieve is called with purpose "valuation" for a known card
  Then chunks include valuation and/or condition source_ids from the expanded set
  When retrieve is called with a query targeting authenticity checklist topics
  Then at least one auth.* / self-auth chunk is eligible

Scenario: No live crawl on user path
  Given a visitor opens a card or triggers estimate_listing
  When poke-rag serves retrieve or prefetch
  Then no outbound crawl or index rebuild is started for that request
```

---

## RAG-IDX-001 — 嵌入与索引构建

```gherkin
Scenario: Build index from corpus version
  Given corpus files changed in a Git commit
  When build-index runs for corpus_version N
  Then chunks are written to PostgreSQL with pgvector embeddings
  And embedded_at and corpus_version N are recorded on each chunk

Scenario: Failed build keeps previous index
  Given corpus_version N-1 index is active
  When build-index fails for version N
  Then retrieval continues to serve version N-1
  And operators receive a failure signal

Scenario: Chunking preserves metadata
  Given a corpus markdown file with YAML frontmatter
  When the file is split into chunks
  Then each chunk inherits source_id, topics, print_langs, and tcgdex_set_tags from frontmatter
```

---

## RAG-RET-001 — Top-k 检索

```gherkin
Scenario: Retrieve by card context returns ranked snippets
  Given indexed chunks about NM conditioning and market price semantics
  When retrieve is called with tcgdex_card_id, condition_code "NM", and purpose "valuation"
  Then up to RAG_TOP_K chunks are returned
  And each chunk includes source_id and excerpt text
  And corpusVersion matches the active index

Scenario: Hybrid filter by topic and print language
  Given chunks tagged print_langs ["ja"] and topics condition.regional-ja
  When retrieve is called with printLang "ja"
  Then JA-relevant chunks may rank higher or filter applies per implementation
  And chunks tagged print_langs ["any"] remain eligible

Scenario: Prefetch cache stores retrieve result
  Given a user opened official card "base1-4"
  When async rag_prefetch completes
  Then cache key rag:cache:base1-4:* contains serialized chunks until TTL expires
  And subsequent synchronous retrieve may set cacheHit true
```

---

## RAG-RET-002 — 空结果与范围限制

```gherkin
Scenario: Empty retrieval is valid
  Given no indexed chunk matches the query filters
  When retrieve runs
  Then an empty chunks array is returned
  And no error is raised to the caller

Scenario: Index unavailable degrades safely
  Given pgvector index is unreachable
  When retrieve runs during valuate
  Then empty chunks or explicit unavailable flag is returned within timeout
  And catalog or official card HTTP responses are unaffected

Scenario: Un-ingested web content is never returned
  Given content exists only on the public web and not in knowledge/corpus/
  When retrieve runs
  Then that content never appears in chunks
```

---

## AGT-RAG-001 — Agent 检索并注入（C3）

```gherkin
Scenario: poke_rag_retrieve tool wraps retriever contract
  Given the agent valuate task runs for tcgdex_card_id "base1-4"
  When the model calls poke_rag_retrieve
  Then the tool returns the same shape as RagRetrieveResponse in rag-design
  And tool output is truncated before appending to the message history

Scenario: Agent marks RAG unavailable in valuation sources
  Given poke_rag_retrieve returns no chunks due to timeout
  When finish_valuation is produced
  Then sources.rag.unavailable is true
  And the model does not fabricate source_ids

Scenario: Browse prefetch does not block BFF card detail
  Given GET /api/cards/:id is served
  When rag_prefetch is enqueued asynchronously
  Then the HTTP response completes with TCGdex payload before prefetch finishes
```

**Agent 详情：** [`agent/agent-ac.md`](../agent/agent-ac.md) · AGT-RAG-001

---

## 在线行为（浏览 vs 估价）

```gherkin
Scenario: Official card open triggers async prefetch only
  Given a visitor opens printing detail
  When the BFF returns card data
  Then the response latency does not wait for vector search beyond TCGdex fetch
  And prefetch may populate cache for later valuate

Scenario: Valuate uses sync retrieve with cache preference
  Given prefetch cache exists for the printing and purpose valuation
  When valuate calls C3
  Then cacheHit may avoid repeated vector query
  And chunks still include source_id for attribution
```

---

## 合规与内容边界

```gherkin
Scenario: Corpus excerpts are non-official context
  Given chunks from tcgplayer-conditioning-guide or self-valuation-disclaimer
  When injected into agent context
  Then they support reasoning about condition and price semantics
  And must not be surfaced to users as official Pokémon or shop appraisal

Scenario: Blog-sourced coefficients are labeled reference only
  Given a chunk from source_type blog with price adjustment percentages
  When retrieved for valuation
  Then agent prompts treat it as non-binding context
```

---

## 修订记录

| 日期 | 说明 |
| --- | --- |
| 2026-08-09 | 初版：对齐 rag-design §4–§10 |
