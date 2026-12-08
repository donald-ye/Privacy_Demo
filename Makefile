# Privacy Decision Tool
#
# `make` on its own lists the targets. The usual loop is:
#   make dev      run it locally with hot reload
#   make test     run the unit tests
#   make check    typecheck + tests + production build (run before submitting)

.DEFAULT_GOAL := help
SHELL := /bin/bash

NODE_MIN := 22
PORT ?= 5173
PREVIEW_PORT ?= 4173
NPM := npm --no-fund --no-audit

.PHONY: help
help: ## Show this list
	@echo "Privacy Decision Tool"
	@echo
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

.PHONY: doctor
doctor: ## Check that Node and npm are installed and recent enough
	@command -v node >/dev/null 2>&1 || { echo "Node.js not found. Install Node $(NODE_MIN)+ (e.g. 'brew install node')."; exit 1; }
	@command -v npm >/dev/null 2>&1 || { echo "npm not found. It normally ships with Node."; exit 1; }
	@major=$$(node -p 'process.versions.node.split(".")[0]'); \
	if [ "$$major" -lt "$(NODE_MIN)" ]; then echo "Node $$(node -v) found, need $(NODE_MIN) or newer."; exit 1; fi
	@echo "node $$(node -v), npm $$(npm -v)"

# Reinstall only when the manifest or lockfile changes.
node_modules/.installed: package.json package-lock.json
	@$(MAKE) --no-print-directory doctor
	$(NPM) ci
	@touch $@

.PHONY: install
install: node_modules/.installed ## Install dependencies (npm ci, from the lockfile)

.PHONY: dev
dev: install ## Run locally with hot reload and open the browser
	npx vite --port $(PORT) --open

.PHONY: test
test: install ## Run the unit tests once
	npx vitest run

.PHONY: test-watch
test-watch: install ## Re-run tests on every save
	npx vitest

.PHONY: typecheck
typecheck: install ## Type-check without building
	npx tsc --noEmit

.PHONY: build
build: install ## Production build into dist/
	npx tsc --noEmit
	npx vite build

.PHONY: preview
preview: build ## Serve the production build locally
	npx vite preview --port $(PREVIEW_PORT) --open

.PHONY: standalone
standalone: install ## Build one self-contained HTML file in dist-standalone/ (opens from disk, no server)
	npx tsc --noEmit
	npx vite build --mode standalone
	@echo
	@echo "Open dist-standalone/index.html in any browser."

.PHONY: open
open: standalone ## Build the standalone file and open it
	@open dist-standalone/index.html 2>/dev/null || xdg-open dist-standalone/index.html

.PHONY: check
check: typecheck test build ## Everything that should pass before a demo or submission

.PHONY: clean
clean: ## Remove build output
	rm -rf dist dist-standalone

.PHONY: distclean
distclean: clean ## Remove build output and node_modules
	rm -rf node_modules
