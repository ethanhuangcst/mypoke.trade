# MyPoke.Trade

AI-assisted Pokémon TCG collection helper (no trading or payments).

Product specs live under [`specs/`](./specs/) — start with [`requirement.md`](./specs/requirement.md), [`mvp-plan.md`](./specs/mvp-plan.md) (ten MVPs; closed-loop = real deps on that slice’s path; no mock/stub for acceptance), [`ui-guideline.md`](./specs/ui-guideline.md), Poke-RAG design [`specs/rag/rag-design.md`](./specs/rag/rag-design.md), and static mockups in [`specs/ui-mockup/`](./specs/ui-mockup/).

Real-photo fixtures for image-search / condition Live checks: [`test-cards/`](./test-cards/) (all photos in `exemplars/` — 14 project-owned + 210 TCGrader samples; see that folder’s README and [`specs/test-strategy.md`](./specs/test-strategy.md) §7.5.1). Not used by default CI.

### M01 (guest browse)

**Status: Done** (2026-08-09). Guest browse against real TCGdex; print pools `en` / `zh-tw` / `ja` / `all`.

```bash
make install   # or npm install
make dev       # http://localhost:3000 → /zh-CN/catalog
npm test
npm run test:coverage
npm run test:e2e
npm run smoke:m01   # live TCGdex closed-loop smoke
```

Requires `TCGDEX_BASE_URL` in `.env.local`.

## Setup

```bash
cp .env.example .env.local
# fill secrets from specs/keys.cn.md
make install
make verify-apis
make dev
```

## Make targets

| Target | Purpose |
| --- | --- |
| `make install` | Install dependencies |
| `make dev` | Dev server (foreground) |
| `make up` / `make down` | Background stack start/stop |
| `make verify-apis` | Smoke-check Qwen, Resend, TCGdex, PostgreSQL |
| `make test` | Unit/component tests |
