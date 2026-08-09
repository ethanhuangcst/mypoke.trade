# Local poketrade-agent + translate (M05)

## Process

From repo root:

- `npm run agent` — foreground agent on `AGENT_PORT` (default `3101`)
- `make up` — Postgres + Web + Agent (PID files `.dev.pid` / `.agent.pid`)
- `make down` — stops Web, Agent, and Postgres

Agent loads `.env` then `.env.local` (local wins). Prompts are read from `src/prompts/` via `src/agent/prompts.ts` (AGT-PRMPT-001).

## Env split

| Variable | Where | Purpose |
| --- | --- | --- |
| `QWEN_API_KEY`, `QWEN_BASE_URL`, `QWEN_CHAT_MODEL` | Agent process | DashScope Chat |
| `AGENT_SERVICE_TOKEN` | Agent + Web | Shared secret (`Authorization: Bearer …`) |
| `AGENT_BASE_URL` | Web BFF | e.g. `http://127.0.0.1:3101` |
| `AGENT_PORT` | Agent | Listen port |

Browser never receives QWEN keys. Web calls `POST /api/agent/translate` → agent `POST /v1/tasks/translate`.

## Translate path (M05)

Short path (no multi-tool loop):

1. `loadSystemPrompt` + `loadTaskPrompt("translate")`
2. One DashScope Chat completion
3. Parse JSON → Zod `finishTranslationSchema`

UI triggers translate only when **UI locale ∈ {zh-CN, ja}** and **printLanguage === `en`**. Failure keeps print-language name + `error.agent.translate_failed` (never surface “Timeout”).

**Not a print-language conflict:** `zh-tw` / `ja` prints skip Agent translate (pool text is already the print truth). English prints keep EN art/facts; UI locale only drives Phase B display fields.

**Species name grounding (BFF):** After Agent `translate`, `POST /api/agent/translate` overwrites `fields.name` via PokeAPI tables (`species-name-aliases.json` → `enToZhHans` / `enToJa`) when the English source name matches a known species. This blocks LLM species swaps (observed: Surskit → 小球飞鱼). Description / setName still come from the model. Trainer/Energy names without a species hit keep the LLM string. **`fields.name` stays a pure translation** (e.g. `溜溜糖球`).

**Card title composition (UI only, APP-PRNT-003):** On detail surfaces (official / owned / previous / want→detail), when Phase B succeeds, show `{printName}/{translatedName}` with a half-width `/` and no spaces (e.g. `Surskit/溜溜糖球`). Do not compose this string in the Agent or BFF response. Catalog list tiles keep print names only. Decision: [`ADR-010`](../../adr/ADR-010-bilingual-card-title-ui-compose.md).

## Smoke

```bash
make up
npm run smoke:m05
```

Requires real DashScope credentials. E2E: `e2e/m05-translate.spec.ts`.
