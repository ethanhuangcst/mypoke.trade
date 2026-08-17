---
title: kb.agent-mate.ai — Pokémon TCG knowledge packing list
type: ops-lesson
status: active
as_of: 2026-08-12
tags:
  - agent-mate
  - kb
  - pokemon-tcg
  - corpus
related_spec: specs/rag/rag-design.md
related:
  - knowledge/rag/pokemon-knowledge-inventory.md
  - knowledge/rag/poke-rag-source-research.md
---

# kb.agent-mate.ai — Pokémon TCG knowledge packing list

Target: [kb.agent-mate.ai](https://kb.agent-mate.ai/guide)（私人知识库；MCP / REST；提案概述 ≤400 字；确认后才入库）。

Scope for this pack: **Pokémon TCG domain** that helps valuation, condition, variant, authenticity, and market-price *semantics* — same bar as Poke-RAG §4. Not anime lore, not Pokédex species tables, not live prices.

## What to upload (ready now)

Upload each Markdown under `knowledge/corpus/` **as one knowledge item** (keep frontmatter — attribution + topics help retrieval).

**33 files · already curated · `npm run rag:verify-corpus` OK**

### condition/ (15)

| File | source_id | Type |
| --- | --- | --- |
| `condition/self-tcgplayer-five-grade-map.md` | self-tcgplayer-five-grade-map | self |
| `condition/self-raw-vs-psa.md` | self-raw-vs-psa | self |
| `condition/self-grading-subjectivity.md` | self-grading-subjectivity | self |
| `condition/tcgplayer-conditioning-guide.md` | tcgplayer-conditioning-guide | marketplace |
| `condition/tcgplayer-conditioning-pr.md` | tcgplayer-conditioning-pr | marketplace |
| `condition/psa-grading-standards.md` | psa-grading-standards | official |
| `condition/psa-grade-explanation.md` | psa-grade-explanation | official |
| `condition/psa-grader-notes.md` | psa-grader-notes | official |
| `condition/cardmarket-card-condition.md` | cardmarket-card-condition | marketplace |
| `condition/cardmarket-incorrect-grade.md` | cardmarket-incorrect-grade | marketplace |
| `condition/cardmarket-seller-guide.md` | cardmarket-seller-guide | marketplace |
| `condition/eyevo-jp-condition-guide.md` | eyevo-jp-condition-guide | blog |
| `condition/ka-nabell-jp-conditions.md` | ka-nabell-jp-conditions | marketplace |
| `condition/grand-my-jp-handling.md` | grand-my-jp-handling | marketplace |
| `condition/shiraishi-jp-buyback.md` | shiraishi-jp-buyback | blog |

### valuation/ (7)

| File | source_id | Type |
| --- | --- | --- |
| `valuation/self-market-vs-listing.md` | self-market-vs-listing | self |
| `valuation/self-condition-price-independence.md` | self-condition-price-independence | self |
| `valuation/self-valuation-disclaimer.md` | self-valuation-disclaimer | self |
| `valuation/tcgplayer-market-price-help.md` | tcgplayer-market-price-help | marketplace |
| `valuation/tcgplayer-price-points-help.md` | tcgplayer-price-points-help | marketplace |
| `valuation/invelocity-market-price-explained.md` | invelocity-market-price-explained | blog |
| `valuation/pokemonpricing-market-price-limits.md` | pokemonpricing-market-price-limits | blog |

### variant/ (7)

| File | source_id | Type |
| --- | --- | --- |
| `variant/tcgplayer-rarity-help.md` | tcgplayer-rarity-help | marketplace |
| `variant/pokemon-sv-rarity-news.md` | pokemon-sv-rarity-news | official |
| `variant/pokemon-tcg-database-help.md` | pokemon-tcg-database-help | official |
| `variant/bulbapedia-holofoil.md` | bulbapedia-holofoil | wiki |
| `variant/cardmarket-pokemon-listing.md` | cardmarket-pokemon-listing | marketplace |
| `variant/pokemon-carddex-pdf.md` | pokemon-carddex-pdf | official |
| `variant/bindercollection-rarities-guide.md` | bindercollection-rarities-guide | blog |

### auth/ (4)

| File | source_id | Type |
| --- | --- | --- |
| `auth/self-auth-checklist.md` | self-auth-checklist | self |
| `auth/pokemon-support-counterfeit.md` | pokemon-support-counterfeit | official |
| `auth/beckett-spot-fake.md` | beckett-spot-fake | blog |
| `auth/psa-cert-verification.md` | psa-cert-verification | official |

### Suggested kb.agent-mate tags / folders

| Tag | Files |
| --- | --- |
| `pokemon-tcg/condition` | condition/* |
| `pokemon-tcg/valuation` | valuation/* |
| `pokemon-tcg/variant` | variant/* |
| `pokemon-tcg/auth` | auth/* |
| `mypoke` | all (project ownership) |

### Propose overview template (≤400 字)

Example for `self-tcgplayer-five-grade-map`:

> MyPoke.trade 产品品相码 NM/LP/MP/HP/DMG 与 TCGplayer 五档一一对应；估价须以用户所选档位为准，不得擅自升降档；同印刷版不同品相独立市价。来源：自写映射。

## Do **not** upload to agent-mate KB

| Path / content | Reason |
| --- | --- |
| `specs/knowledge/ui/*` · `ops/*` · `testing/*` | 工程/UI/运维，非 TCG 领域 |
| `specs/knowledge/agent/*` | Agent 能力边界（给开发者） |
| `.env*` · API keys · tokens | 密钥 |
| `public/uploads/**` · 用户照片 | 隐私 / 非领域 |
| `test-cards/**` · exemplars JSON | 视觉 few-shot，非文本 KB |
| TCGdex 全量卡 JSON / 实时牌价 | 结构化 C2；会过期且体积大 |
| 动画、游戏图鉴、攻略站全文 | 超出 TCG 收藏助手范围 |
| Discord / eBay sold 爬取 | 噪声、许可、不可溯源 |

## Optional later (not in pack yet)

Only after product need; still must be **short curated Markdown**, not dumps:

1. Self-written print-language vs UI locale glossary  
2. Self-written JP shop grade ↔ NM/LP map (consolidate existing JP excerpts)  
3. Promo / chase identification notes (no live auction prices)

## How to ingest into kb.agent-mate.ai

1. Get user API Key ([guide](https://kb.agent-mate.ai/guide) §2).  
2. Via MCP (`kb_external_search` / propose / confirm) or REST `/api/v1/kb/*` — **confirm before persist**.  
3. Prefer uploading the 33 corpus files as documents; or propose from repo path `knowledge/corpus/...`.  
4. After upload, smoke: `kb_internal_search` with queries like「NM 与 PSA」「Market Price 不是挂牌价」「Reverse Holo 不是稀有度」「假 slab cert」.

## Links

- Corpus root: [`knowledge/corpus/`](../../../knowledge/corpus/)  
- Repo inventory: [`pokemon-knowledge-inventory.md`](./pokemon-knowledge-inventory.md)  
- Source research: [`poke-rag-source-research.md`](./poke-rag-source-research.md)  
- Product RAG design: [`specs/rag/rag-design.md`](../../rag/rag-design.md) §4
