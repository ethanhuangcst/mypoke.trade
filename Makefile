.PHONY: help dev up down install test lint verify-apis

.DEFAULT_GOAL := help

# Three independent services (ADR-006): mypoke-web · poketrade-agent · poke-rag
# Until apps/agent and apps/rag exist, up/dev start Web only; wire AGENT_BASE_URL / RAG_BASE_URL when available.

PID_FILE := .dev.pid

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?##' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf " %-14s %s\n", $$1, $$2}'
	@echo ""
	@echo " Stack: WebApp + Agent + RAG are separate processes (specs/adr/ADR-006)."

install: ## Install npm dependencies
	npm install --registry=https://registry.npmmirror.com

dev: ## Start WebApp (foreground); Agent/RAG run as separate services when present
	npm run dev

up: ## Start local stack in background (Web now; add Agent+RAG processes when apps exist)
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
		echo "Web already running (pid $$(cat $(PID_FILE)))"; \
	else \
		npm run dev > .dev.log 2>&1 & echo $$! > $(PID_FILE); \
		echo "Started Web (pid $$(cat $(PID_FILE)))"; \
	fi
	@echo "TODO when ready: start apps/agent and apps/rag (see architecture §3 / ADR-006)"

down: ## Stop local stack
	@if [ -f $(PID_FILE) ]; then \
		kill $$(cat $(PID_FILE)) 2>/dev/null || true; \
		rm -f $(PID_FILE); \
	fi
	@-pkill -f "next dev" 2>/dev/null || true
	@echo "Stopped (Web). Stop Agent/RAG PIDs separately if running."

test: ## Run unit/component tests
	npm test

lint: ## Run ESLint
	npm run lint

verify-apis: ## Verify third-party APIs and database
	npm run verify:apis
