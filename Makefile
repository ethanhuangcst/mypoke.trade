.PHONY: help dev up down db-up db-down db-rag-up db-migrate agent rag rag-index install test lint verify-apis docker-build-local

.DEFAULT_GOAL := help

# Three independent services (ADR-006): mypoke-web · poketrade-agent · poke-rag
# M06+: local stack = App Postgres + RAG Postgres + Web + Agent + RAG.

PID_FILE := .dev.pid
AGENT_PID_FILE := .agent.pid
RAG_PID_FILE := .rag.pid

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?##' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf " %-14s %s\n", $$1, $$2}'
	@echo ""
	@echo " Stack: App Postgres + RAG Postgres + Web + Agent + RAG (ADR-006)."

install: ## Install npm dependencies
	npm install --registry=https://registry.npmmirror.com

db-up: ## Start App Postgres (Docker Compose)
	docker compose up -d postgres
	@echo "Waiting for App Postgres…"; \
	for i in 1 2 3 4 5 6 7 8 9 10 11 12; do \
		docker compose exec -T postgres pg_isready -U mypoke -d mypoke >/dev/null 2>&1 && break; \
		sleep 1; \
	done

db-rag-up: ## Start RAG Postgres (pgvector)
	docker compose up -d postgres-rag
	@echo "Waiting for RAG Postgres…"; \
	for i in 1 2 3 4 5 6 7 8 9 10 11 12; do \
		docker compose exec -T postgres-rag pg_isready -U mypoke -d mypoke_rag >/dev/null 2>&1 && break; \
		sleep 1; \
	done

db-down: ## Stop all Compose Postgres services
	docker compose down

db-migrate: ## Apply Drizzle migrations (uses shell env; source .env.local if Next uses it)
	@set -a; \
		[ -f .env ] && . ./.env; \
		[ -f .env.local ] && . ./.env.local; \
		set +a; \
		npm run db:migrate

dev: ## Start WebApp (foreground); ensure Postgres via make db-up
	npm run dev

agent: ## Start poketrade-agent (foreground)
	npm run agent

rag: ## Start poke-rag (foreground)
	npm run rag

rag-index: ## Build RAG vector index from knowledge/corpus
	npm run rag:index

up: ## Start Postgres(app+rag) + Web + Agent + RAG in background
	@$(MAKE) db-up
	@$(MAKE) db-rag-up
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
		echo "Web already running (pid $$(cat $(PID_FILE)))"; \
	else \
		nohup npm run dev > .dev.log 2>&1 & echo $$! > $(PID_FILE); \
		echo "Started Web (pid $$(cat $(PID_FILE)))"; \
	fi
	@if [ -f $(AGENT_PID_FILE) ] && kill -0 $$(cat $(AGENT_PID_FILE)) 2>/dev/null; then \
		echo "Agent already running (pid $$(cat $(AGENT_PID_FILE)))"; \
	else \
		nohup npm run agent > .agent.log 2>&1 & echo $$! > $(AGENT_PID_FILE); \
		echo "Started Agent (pid $$(cat $(AGENT_PID_FILE)))"; \
	fi
	@if [ -f $(RAG_PID_FILE) ] && kill -0 $$(cat $(RAG_PID_FILE)) 2>/dev/null; then \
		echo "RAG already running (pid $$(cat $(RAG_PID_FILE)))"; \
	else \
		nohup npm run rag > .rag.log 2>&1 & echo $$! > $(RAG_PID_FILE); \
		echo "Started RAG (pid $$(cat $(RAG_PID_FILE)))"; \
	fi

down: ## Stop Web, Agent, RAG, and Postgres
	@if [ -f $(PID_FILE) ]; then \
		kill $$(cat $(PID_FILE)) 2>/dev/null || true; \
		rm -f $(PID_FILE); \
	fi
	@if [ -f $(AGENT_PID_FILE) ]; then \
		kill $$(cat $(AGENT_PID_FILE)) 2>/dev/null || true; \
		rm -f $(AGENT_PID_FILE); \
	fi
	@if [ -f $(RAG_PID_FILE) ]; then \
		kill $$(cat $(RAG_PID_FILE)) 2>/dev/null || true; \
		rm -f $(RAG_PID_FILE); \
	fi
	@-pkill -f "next dev" 2>/dev/null || true
	@-pkill -f "apps/agent/src/server.ts" 2>/dev/null || true
	@-pkill -f "apps/rag/src/server.ts" 2>/dev/null || true
	@$(MAKE) db-down
	@echo "Stopped Web + Agent + RAG + Postgres."

test: ## Run unit/component tests
	npm test

lint: ## Run ESLint
	npm run lint

verify-apis: ## Verify third-party APIs and database
	npm run verify:apis

docker-build-local: ## Build prod images locally (web/agent/rag/postgres-rag)
	docker build -f docker/Dockerfile.web -t ghcr.io/ethanhuangcst/mypoke.trade/web:local .
	docker build -f docker/Dockerfile.agent -t ghcr.io/ethanhuangcst/mypoke.trade/agent:local .
	docker build -f docker/Dockerfile.rag -t ghcr.io/ethanhuangcst/mypoke.trade/rag:local .
	docker build -f docker/Dockerfile.postgres-rag -t ghcr.io/ethanhuangcst/mypoke.trade/postgres-rag:local .

compose-prod-config: ## Validate docker-compose.prod.yml (requires dummy env)
	RAG_PG_PASSWORD=dummy DATABASE_URL=postgresql://u:p@h:5432/db SESSION_SECRET=dummy-session-secret-32chars-min AGENT_SERVICE_TOKEN=t RAG_SERVICE_TOKEN=t \
		docker compose -f docker-compose.prod.yml config >/dev/null \
		&& echo "docker-compose.prod.yml OK"
