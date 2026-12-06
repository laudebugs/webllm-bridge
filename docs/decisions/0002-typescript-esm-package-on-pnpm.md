# 0002. Build webllm-bridge as an ESM-only TypeScript package with pnpm, Vitest and Biome

- **Status:** Proposed
- **Date:** 2026-12-06
- **Plan:** [build-the-bridge.md, D9](../plans/build-the-bridge.md#4-decisions)

## Context

webllm-bridge runs in browsers and Web Workers beside WebLLM, which ships as ESM. Most of its first code comes from buildanagent's playground, which uses strict TypeScript, Vitest, Biome and pnpm on Node 22 ([research report](../research/open-model-tool-calling/README.md#buildanagents-code-and-data-are-the-head-start-under-their-own-licences)). Adopting the same stack lets that code and its tests move over with little change.

## Decision

The package is ESM-only TypeScript, installed with pnpm, tested with Vitest and checked with Biome, with every tool pinned to an exact version.

- **Language and module format:** TypeScript 7.0.2, compiled by `tsc` to ESM in `dist/` with declarations. TypeScript resolves modules as `nodenext`, so every relative import carries its `.js` extension and `dist/` loads in browsers and Node unchanged. The package is `"type": "module"` with `sideEffects: false`, and it has no CommonJS build.
- **Two type-check configurations:** `tsconfig.json` checks `src/` with DOM types but no Node types, so library code cannot reach Node APIs by accident. `test/tsconfig.json` adds Node types for the tests. Both use `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. The DOM and WebWorker libs declare clashing globals, so worker code will get a third configuration with only WebWorker.
- **Package manager:** pnpm 10.34.9, pinned in `packageManager` and installed through Corepack, with `save-exact` and a committed lockfile. Node 22 is pinned in `.nvmrc`; `engines` accepts `^22.12.0 || ^24.0.0 || >=26.0.0`, the range Vitest and Vite require.
- **Tests:** Vitest 5.1.2.
- **Lint and format:** Biome 2.6.9, with 2-space indent, double quotes, semicolons, trailing commas and 120 columns. It skips `scripts/` and `.agents/` and `.claude/`, because the scaffold's doc-check scripts (tested by `node --test`) and the vendored skills keep their upstream style.
- **Versions:** each tool is pinned to its newest release that was at least a week old on 2026-12-06. `.npmrc` sets pnpm's `minimum-release-age` to seven days, and Dependabot's npm updates keep the same seven-day cooldown.

## Consequences

- `package.json` already carries `exports`, `files` and `sideEffects` while it stays `private`, so the 0.1 release (R1) changes only `private` and the version.
- `make check-code` runs both type-checks and Biome, `make test` runs the scaffold's script tests and Vitest, and CI runs the same targets.
- A Node-only helper used in tests must live under `test/`, never in `src/`.
- `@mlc-ai/web-llm` joins as a peer dependency in B9. The real-model test engines (C1, C2) live under `test/`.

## Alternatives considered

- **Bun as runtime and package manager:** buildanagent measured Bun and kept pnpm, so code moved across from there would need every script rechecked under Bun.
- **Jest:** its ESM support needs extra configuration, and Vitest already runs buildanagent's tests unchanged.
- **ESLint with Prettier:** two tools and more configuration, where Biome does both. Biome's rule set is smaller, but this package needs no plugin rules yet.
- **A dual ESM and CommonJS build:** WebLLM and every target bundler accept ESM, and a second build doubles what has to be tested.
