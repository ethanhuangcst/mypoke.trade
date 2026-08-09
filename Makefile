.PHONY: help dev up down install test lint verify-apis

.DEFAULT_GOAL := help

PID_FILE := .dev.pid

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?##' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf " %-14s %s\n", $$1, $$2}'

install: ## Install npm dependencies
	npm install --registry=https://registry.npmmirror.com

dev: ## Start development server (foreground)
	npm run dev

up: ## Start local stack (background)
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
		echo "Already running (pid $$(cat $(PID_FILE)))"; \
	else \
		npm run dev > .dev.log 2>&1 & echo $$! > $(PID_FILE); \
		echo "Started (pid $$(cat $(PID_FILE)))"; \
	fi

down: ## Stop local stack
	@if [ -f $(PID_FILE) ]; then \
		kill $$(cat $(PID_FILE)) 2>/dev/null || true; \
		rm -f $(PID_FILE); \
	fi
	@-pkill -f "next dev" 2>/dev/null || true
	@echo "Stopped"

test: ## Run unit/component tests
	npm test

lint: ## Run ESLint
	npm run lint

verify-apis: ## Verify third-party APIs and database
	npm run verify:apis
