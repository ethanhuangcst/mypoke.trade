---
title: Pokémon-related knowledge inventory (corpus vs not)
type: research-note
status: active
as_of: 2026-08-12
tags:
  - rag
  - corpus
  - pokemon-tcg
related_spec: specs/rag/rag-design.md
related:
  - knowledge/rag/poke-rag-source-research.md
  - rag/rag-design.md
---

# Pokémon-related knowledge inventory

Inventory of Pokémon TCG knowledge in this repo, classified for **Poke-RAG corpus** (`knowledge/corpus/`) vs product/ops notes that must **not** be indexed.

Gate: `npm run rag:verify-corpus` · §4 list in [`rag-design.md`](../../rag/rag-design.md) · research: [`poke-rag-source-research.md`](./poke-rag-source-research.md).

## Decision rule (what may enter the knowledge base)

**Enter corpus only if** all hold:

1. Helps Agent **C3 / valuation / listing_estimate / condition / variant / auth** (not catalog CRUD)
2. Is **curated excerpt or self-written** Markdown with frontmatter (`source_id`, topics, license)
3. Is **not** live prices, full card tables, or request-time crawl
4. Fits topics: `condition.*` · `pricing.*` · `variant.*` · `auth.*` · `valuation.disclaimer`

## Already in corpus (RAG-CORP-002 · corpus_version 2)

33 files · 33 required `source_id`s — **complete vs §4.1–4.4**.

| Topic folder | Count | Role |
| --- | --- | --- |
| `condition/` | 15 | TCGplayer / PSA / Cardmarket / JP shop + `self-*` maps |
| `valuation/` | 7 | Market vs listing semantics + disclaimers |
| `variant/` | 7 | Rarity / finish / Reverse Holo ≠ rarity |
| `auth/` | 4 | Counterfeit + slab cert checklist |

**Self-written (preferred when conflict):**  
`self-tcgplayer-five-grade-map` · `self-raw-vs-psa` · `self-grading-subjectivity` · `self-market-vs-listing` · `self-condition-price-independence` · `self-valuation-disclaimer` · `self-auth-checklist`

## Repo Pokémon knowledge that should **not** enter corpus

| Location | Why exclude |
| --- | --- |
| `specs/knowledge/ui/*` | Product UI chrome; not domain retrieval |
| `specs/knowledge/ops/*` | Runbooks (agent, RAG ops, uploads, password) |
| `specs/knowledge/agent/*` | Capability / task boundaries for engineers |
| `specs/knowledge/testing/*` | Eval packs, mismatch logs, exemplar deltas |
| `specs/knowledge/domain/condition-codes.md` | API enum convention (already mirrored by `self-tcgplayer-five-grade-map` for RAG) |
| `specs/knowledge/tcgdex-i18n-probe.md` | C2 print-pool engineering; not C3 prose |
| `specs/knowledge/ui/print-language-pools.md` | Same — catalog/search, not RAG |
| `test-cards/` · exemplars JSON | Vision few-shot assets (ADR-019/023), not RAG chunks |
| TCGdex / MCP card JSON | Structured C2 (rag-design §4.5) |
| User uploads / session previews | Ephemeral; C4 |

## Candidates for a **future** corpus expansion (not in §4 yet)

Prioritize only if valuation / listing / condition retrieval still misses these themes after M11.

| Candidate theme | Example sources / notes | Suggested topics | Priority |
| --- | --- | --- | --- |
| **Promo / chase-card context** (Illustrator-class, museum promos) | Official contest history, auction houses’ **non-price** identification notes; **no** live hammer prices | `variant.promo` (new) · `pricing.liquidity` | Medium — catalog gap is mainly **C2 coverage**, not RAG |
| **TCGdex / CDN art gaps** | Ops note that missing `image` ≠ missing card (e.g. SVP Felt Hat) | Better as **product AC / ADR**, not RAG | Low for corpus |
| **Sealed product vs single** | Pokémon sealed guides (if curated) | `pricing.semantics` | Low (product is singles-first) |
| **Language / print pool glossary** | Short self-written: EN vs JA vs ZH-TW **printing** vs UI locale | `variant.print-lang` (new) | Medium — reduces Agent confusion; keep numbers on C2 |
| **Grading company map** beyond PSA** | CGC / BGS scale bridge (self-written, cross-check official) | `condition.psa-bridge` | Low until product supports slabs deeply |
| **JP buyback / shop scale matrix** | Already have Eyevo / カーナベル / グラン / 白石 — could add **one** self-written JP↔TCGPlayer map | `condition.regional-ja` | Medium if JP valuates dominate |
| Refresh of §4 URLs | Help Center / PSA pages drift | Same `source_id`, bump `corpus_version` | Ongoing ops |

**Do not add as corpus:** full Pokémon species Pokédex, anime lore, video-game walkthroughs, Discord “comps”, eBay sold scrapes.

## Suggested next ingest (if expanding)

1. **Self-written** `self-print-lang-vs-ui-locale` — 1–2 screens; high leverage, low license risk.  
2. **Self-written** `self-jp-condition-bridge` — consolidate JP shop scales already excerpted.  
3. Only then add new third-party promo/identification excerpts under a new §4.x with AC + `REQUIRED_SOURCE_IDS`.

## Links

- Corpus tree: [`knowledge/corpus/`](../../../knowledge/corpus/)  
- **agent-mate pack:** [`agent-mate-kb-pokemon-pack.md`](./agent-mate-kb-pokemon-pack.md)  
- Verify: `npm run rag:verify-corpus` · Index: `npm run rag:index`  
- Research origins: [`poke-rag-source-research.md`](./poke-rag-source-research.md)
