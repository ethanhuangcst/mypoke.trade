.PHONY: help dev up down db-up db-down db-migrate agent install test lint verify-apis

.DEFAULT_GOAL := help

# Three independent services (ADR-006): mypoke-web · poketrade-agent · poke-rag
# M05+: local stack = Postgres (compose) + Web + Agent.

PID_FILE := .dev.pid
AGENT_PID_FILE := .agent.pid

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?##' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf " %-14s %s\n", $$1, $$2}'
	@echo ""
	@echo " Stack: Postgres + WebApp + Agent (ADR-006). RAG wires in M06+."

install: ## Install npm dependencies
	npm install --registry=https://registry.npmmirror.com

db-up: ## Start Postgres (Docker Compose)
	docker compose up -d postgres
	@echo "Waiting for Postgres…"; \
	for i in 1 2 3 4 5 6 7 8 9 10 11 12; do \
		docker compose exec -T postgres pg_isready -U mypoke -d mypoke >/dev/null 2>&1 && break; \
		sleep 1; \
	done

db-down: ## Stop Postgres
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

up: ## Start Postgres + Web + Agent in background
	@$(MAKE) db-up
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

down: ## Stop Web, Agent, and Postgres
	@if [ -f $(PID_FILE) ]; then \
		kill $$(cat $(PID_FILE)) 2>/dev/null || true; \
		rm -f $(PID_FILE); \
	fi
	@if [ -f $(AGENT_PID_FILE) ]; then \
		kill $$(cat $(AGENT_PID_FILE)) 2>/dev/null || true; \
		rm -f $(AGENT_PID_FILE); \
	fi
	@-pkill -f "next dev" 2>/dev/null || true
	@-pkill -f "apps/agent/src/server.ts" 2>/dev/null || true
	@$(MAKE) db-down
	@echo "Stopped Web + Agent + Postgres."

test: ## Run unit/component tests
	npm test

lint: ## Run ESLint
	npm run lint

verify-apis: ## Verify third-party APIs and database
	npm run verify:apis
