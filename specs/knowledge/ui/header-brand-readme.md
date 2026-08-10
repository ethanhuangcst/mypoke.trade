---
title: Header brand nav + architecture readme
type: design-direction
status: active
as_of: 2026-08-10
tags:
  - ui
  - chrome
  - i18n
  - architecture
related_spec: specs/ui-guideline.md
related:
  - knowledge/ui/site-dedication-footer.md
  - specs/architecture.md
  - specs/adr/ADR-006-three-independent-services.md
---

# Header brand nav + architecture readme

## Summary

**WebApp header (v2)**

- Pokémon logo + **MyPoke.Trade** stacked **left** (product under logo, same width, centered under the mark).
- Four nav pills share the product-name row but are **page-centered** (not glued to the brand).
- Activating **MyPoke.Trade** opens **`/[locale]/readme`** in a **new tab** (`target="_blank"` · `rel="noopener noreferrer"`).
- Hover / active / visited on the product name: **no** yellow fill, **no** color or weight change, **no** underline. Keyboard `focus-visible` outline stays.

**README chrome**

- Same brand stack **left**; locale **right** (**zh-CN / en** only; labels「中文」/「EN」).
- No main nav, no user chip; **site dedication footer** same as WebApp (`For my son, Aidan`).
- `/ja/readme` redirects to `zh-CN`.
- Page title: **架构说明** / Architecture notes (no ADR eyebrow).
- Product-name hover rules match WebApp.

## Page content (must match product + mockup `22`)

| Block | Notes |
| --- | --- |
| Hero lead | Three services as **disc** bullets: mypoke-web · poketrade-agent · poke-rag |
| Meta | CN/HK · LLM qwen/千问 · TCGdex · App DB ≠ vector DB |
| Goals / principles | Tables aligned with `architecture.md` |
| Logical view | SVG (three services); prose points at `architecture.md` §2 |
| Service cards | **Three cards side-by-side**; each capability **one disc bullet** |
| RAG / Corpus | poke-rag uses the **Corpus** framework; path `knowledge/corpus/{topic}`; topics condition / valuation / variant / auth |
| Docfoot | Sources + product route `(zh-CN / en)` only |

### EN mypoke-web bullets (locked copy)

| Key | Value |
| --- | --- |
| Auth | register / login / reset (Resend) |
| Catalog / Search | TCGdex MCP |
| Image search | Agent - img to text |
| Binder | Owned / previous / want |
| AI valuation | call Agent |
| AI condition | call Agent |
| Agent / RAG Client | timeout, credentials, error mapping |

## Typography

- Body stack: Fredoka / Nunito / mono + **Noto Sans SC** CJK fallback (`globals.css` / ui-guideline §2.2).
- README table headers and meta use the **body** font stack — do not set Chinese meta/th to monospace.
- Styles must restore `list-style: disc` (Tailwind Preflight strips default `ul` markers).

## Prototypes

- `specs/ui-mockup/22-readme.html` + `assets/readme.css` + `assets/readme-i18n.js`
- `specs/ui-mockup/23-header-brand-nav.html` (product name → README **new tab**)

## Specs

- `specs/ui-guideline.md` §3.0.2 / §3.0.3
- `specs/requirement.md` · 导航与鉴权
- `specs/app/app-ac.md` · APP-NAV-001
- `specs/architecture.md` §13 (public `/readme` pointer)

## Implementation map

| Piece | Path |
| --- | --- |
| Route | `src/app/[locale]/readme/page.tsx` (`ja` → `zh-CN`) |
| Body | `src/components/readme/ArchitectureReadme.tsx` |
| Diagram | `src/components/readme/ArchitectureDiagram.tsx` |
| Header | `src/components/layout/AppHeader.tsx` (readme chrome; catalog brand new tab) |
| Locale | `src/components/layout/LocaleSwitch.tsx` (`locales` / `labels`) |
| Footer | `AppFooter` — same dedication on readme |
| Styles | `src/styles/readme.css` (keep in sync with mockup `readme.css`) |
| Copy | `messages/{zh-CN,en,ja}.json` → `readme.*` (ja catalog retained; route redirects) |
| Tests | `ArchitectureReadme.test.tsx` · `AppHeader.test.tsx` |
