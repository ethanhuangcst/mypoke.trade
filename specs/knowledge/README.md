# Knowledge Base

Reusable research conclusions, ops lessons, and domain notes (not code truth).  
Product requirements live under `specs/requirement.md`. Architecture decisions live under `specs/adr/`.

## Index

| Doc | Topic | Updated |
| --- | --- | --- |
| [agent/capabilities.md](./agent/capabilities.md) | poketrade-agent 能力 C1–C7 与 App task 对照（设计见 `specs/agent/`） | 2026-08-09 |
| [agent/ai-listing-estimate.md](./agent/ai-listing-estimate.md) | M11：缺 TCGdex 挂牌时 AI 市价补全（C7 / `estimate_listing`）与 C5 边界 | 2026-08-09 |
| [tcgdex-i18n-probe.md](./tcgdex-i18n-probe.md) | TCGdex 多语言 API 探针与产品策略（印刷池 vs UI locale） | 2026-08-09 |
| [ui/print-language-pools.md](./ui/print-language-pools.md) | 印刷语言八池 `en/fr/it/de/es/pt/zh-tw/ja` + `all`（ADR-007/020）、跨语搜索与稳定 card ref；系列页跨池解析 setId（M10） | 2026-08-10 |
| [rag/poke-rag-source-research.md](./rag/poke-rag-source-research.md) | Poke-RAG 知识源公开调研、RAG 分工与设想评估 | 2026-08-09 |
| [../rag/rag-design.md](../rag/rag-design.md) | Poke-RAG 技术设计（知识源、ingest、检索） | 2026-08-09 |
| [ui/collection-detail-mockups.md](./ui/collection-detail-mockups.md) | 收藏详情 mock 资产地图与成功流变体 | 2026-08-09 |
| [ui/catalog-filter-chips.md](./ui/catalog-filter-chips.md) | 目录筛选芯片：方案 C、选项 i18n、英文疏朗（ADR-011） | 2026-08-09 |
| [ui/catalog-card-tile.md](./ui/catalog-card-tile.md) | 卡牌瓦片四行文案 + 登录态收藏状态底栏 | 2026-08-10 |
| [ui/edit-footer-actions.md](./ui/edit-footer-actions.md) | 我的卡片 / 有过编辑底栏短标签 + 浅云脚条 | 2026-08-10 |
| [ui/site-dedication-footer.md](./ui/site-dedication-footer.md) | 全站献词页脚（固定英文） | 2026-08-10 |
| [ui/header-brand-readme.md](./ui/header-brand-readme.md) | 顶栏品牌导航 + `/readme`（新标签；Corpus；仅 zh-CN/en；三服务卡片） | 2026-08-10 |
| [ui/catalog-grid-real-art.md](./ui/catalog-grid-real-art.md) | 全集/搜索网格：无真实 art 不进网格（ADR-022） | 2026-08-10 |
| [ui/control-chrome-locale.md](./ui/control-chrome-locale.md) | 语言三钮常显、控件 navy+pill、短影与原因区字阶 | 2026-08-09 |
| [ops/local-db-env-precedence.md](./ops/local-db-env-precedence.md) | `.env` vs `.env.local` 与 Compose/远程库迁移对齐 | 2026-08-09 |
| [ops/agent-local-translate.md](./ops/agent-local-translate.md) | M05：本地 agent、translate 短路径、UI 拼 `{印刷原名}/{译文}`（ADR-010） | 2026-08-09 |
| [ops/agent-image-search.md](./ops/agent-image-search.md) | M08：VL 必开、线索 schema（nullish attack / 任意 printLang）、OCR 错号→仅名回退（ADR-024）、八池（ADR-020）、CDN/网格 art（ADR-015/022） | 2026-08-10 |
| [ops/agent-suggest-condition.md](./ops/agent-suggest-condition.md) | M09：`suggest_condition` VL；`smoke:m09`→50 held-out；邻档容差（ADR-017）；AGT-QUAL-001 / few-shot（ADR-019）；结构损伤扫描（ADR-021） | 2026-08-10 |
| [ops/train-exemplars.md](./ops/train-exemplars.md) | AGT-QUAL-001 离线训练 runbook：`label` → `split` → `train:exemplars` → smokes | 2026-08-10 |
| [ops/rag-local-valuate.md](./ops/rag-local-valuate.md) | M06：RAG Postgres、corpus index、valuate 短路径与 smoke | 2026-08-09 |
| [ops/rag-prefetch.md](./ops/rag-prefetch.md) | M10：RAG prefetch（in-process TTL cache + Next.js `after()`），condition-agnostic fallback（ADR-026） | 2026-08-10 |
| [ops/password-reset.md](./ops/password-reset.md) | M10：密码重置全流（Resend + 哈希 token + 不枚举），env 与测试要点（ADR-027） | 2026-08-10 |
| [ops/avatar-db-blob.md](./ops/avatar-db-blob.md) | 头像：sharp 192 WebP → App DB bytea；无 `.data/avatars` | 2026-08-09 |
| [ops/user-image-storage.md](./ops/user-image-storage.md) | 部署：用户图勿落本地盘；找卡 ephemeral / 头像 DB / 副本图待迁对象存储（ADR-029） | 2026-08-10 |
| [testing/test-cards-pack.md](./testing/test-cards-pack.md) | `test-cards/exemplars/` 224 张：origin 角色、150/50 切分、selected-exemplars、闸门对照（ADR-012/025） | 2026-08-10 |
| [testing/image-search-mismatch-findings.md](./testing/image-search-mismatch-findings.md) | M08 以图搜错配/空结果现场结论（持续追加） | 2026-08-09 |
| [testing/exemplars-training-findings.md](./testing/exemplars-training-findings.md) | exemplars 训练首跑结论：饱和闸门不注入；grading-1 为最佳品相样例；稳定性闸门对 p95 过敏感 | 2026-08-10 |
| [testing/exemplars-training-delta.md](./testing/exemplars-training-delta.md) | `train:exemplars` 首跑原始 delta（Phase 1/2 命中率与 p95） | 2026-08-10 |
| [domain/condition-codes.md](./domain/condition-codes.md) | 品相稳定码 `NM|LP|MP|HP|DMG` vs i18n 长文案 | 2026-08-09 |
| [ui/dismiss-to-browse-list.md](./ui/dismiss-to-browse-list.md) | 详情/加入已有关闭用 stash 列表 URL，禁用 history.back | 2026-08-09 |
| [ui/want-one-click-add.md](./ui/want-one-click-add.md) | 想要一键加入、唯一约束与粉边成功流 | 2026-08-09 |
