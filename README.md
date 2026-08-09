# MyPoke.Trade

AI-assisted Pokémon TCG collection helper (no trading or payments).

Product specs live under [`specs/`](./specs/) — start with [`requirement.md`](./specs/requirement.md), [`mvp-plan.md`](./specs/mvp-plan.md) (ten MVPs; closed-loop = real deps on that slice’s path; no mock/stub for acceptance), [`ui-guideline.md`](./specs/ui-guideline.md), Poke-RAG design [`specs/rag/rag-design.md`](./specs/rag/rag-design.md), and static mockups in [`specs/ui-mockup/`](./specs/ui-mockup/).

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
