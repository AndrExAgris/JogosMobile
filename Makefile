# Minijogos: atalhos do projeto.

PNPM := corepack pnpm

.PHONY: help dev test lint typecheck build apk

help: ## Mostra os alvos
	@grep -E '^[a-z]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-10s %s\n", $$1, $$2}'

dev: ## Servidor de desenvolvimento (Vite)
	$(PNPM) install
	$(PNPM) dev

test: ## Testes dos núcleos
	$(PNPM) test

lint: ## ESLint
	$(PNPM) lint

typecheck: ## Checagem de tipos
	$(PNPM) typecheck

build: ## Build do app web em apps/web/dist
	$(PNPM) build

apk: ## APK de debug (precisa do Android SDK e do Node 22)
	$(PNPM) --filter @ja/web cap:sync
	cd apps/web/android && ./gradlew assembleDebug
	@echo "APK em apps/web/android/app/build/outputs/apk/debug/app-debug.apk"
