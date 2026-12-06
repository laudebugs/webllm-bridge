# One task entry point. CI runs exactly these targets, so "green locally" means "green in CI".
# The package's own targets run through pnpm (ADR 0002); `make install` first on a fresh clone.

.PHONY: help install check check-docs check-code fmt test test-real build todos doctor ci

help: ## List targets
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

install: ## Install dependencies exactly as the lockfile records them
	pnpm install --frozen-lockfile

check: check-docs check-code ## Everything CI runs on a pull request

check-docs: ## Todo board, doc index, and fact-check log checks (no network, no build)
	node scripts/check-todos.mjs
	node scripts/check-doc-indexes.mjs
	node scripts/check-fact-log.mjs

check-code: ## Type-check src/ and test/, then lint and format-check with Biome
	pnpm typecheck
	pnpm lint

fmt: ## Format the code and apply Biome's safe lint fixes
	pnpm fmt

test: ## Scaffold script tests, then the package's Vitest suite
	node --test scripts/test/*.test.mjs
	pnpm test

test-real: ## Real models on CPU via a pinned llama-server; RECORD=1 writes new fixtures, RECORD=force overwrites
	RECORD="$(RECORD)" pnpm test:real

build: ## Compile src/ to dist/
	pnpm build

todos: ## Print the todo board (derived, never committed)
	node scripts/check-todos.mjs --board

doctor: ## Check that required tools are installed
	@command -v git >/dev/null || (echo "missing: git" && exit 1)
	@command -v gh  >/dev/null || (echo "missing: gh (GitHub CLI)" && exit 1)
	@command -v node >/dev/null || (echo "missing: node (needed by scripts/)" && exit 1)
	@node -e 'const [maj, min] = process.versions.node.split(".").map(Number); const ok = (maj === 22 && min >= 12) || maj === 24 || maj >= 26; if (!ok) { console.error("node " + process.version + " is outside package.json engines (^22.12.0 || ^24.0.0 || >=26.0.0)"); process.exit(1); }'
	@command -v pnpm >/dev/null || (echo "missing: pnpm (run: corepack enable, or on Node 25+: npm install -g corepack first)" && exit 1)
	@echo "ok"

ci: check test ## The whole fast lane locally
