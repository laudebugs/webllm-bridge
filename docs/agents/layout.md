# Layout

<!-- FILL IN per project. One line per top-level path: what it is, who owns it, which ADR explains it. Keep the long explanations in each folder's own README. -->

| Path | What it holds |
|---|---|
| `src/` | The library's source; browser and Worker code only, no Node APIs ([ADR 0002](../decisions/0002-typescript-esm-package-on-pnpm.md)) |
| `src/testing/` | Test helpers published as `webllm-bridge/testing`, such as `FakeEngine`; browser-safe like the rest of `src/` |
| `src/handlers/` | The format handler contract, its registry, and the streaming helpers every handler shares: the marker holdback and the reasoning splitter |
| `src/webllm/` | The WebLLM engine adapter, `webllmEngine()`, and the mapping from WebLLM's errors to `BridgeError` kinds. It imports no WebLLM code at run time: the caller passes in an engine it created, and `@mlc-ai/web-llm` is a peer dependency |
| `test/` | Vitest tests and Node-only test helpers; `test/tsconfig.json` adds Node types |
| `test/real/` | The CPU real-model tier that `make test-real` runs: an engine that drives llama-server, the pinned `models.json` and its downloader, and record mode ([ADR 0003](../decisions/0003-cpu-engine-for-real-model-tests.md)) |
| `test/fixtures/` | Recorded real model outputs the tests replay; its README gives each file's source and licence |
| `dist/` | Build output from `make build`; not committed |
| `.cache/` | The llama.cpp build and models `make test-real` downloads; not committed |
| `docs/` | Everything written down; see [docs/README.md](../README.md) |
| `spikes/` | Throwaway measurement projects, one folder each with its own pnpm root and results; never imported by `src/` |
| `scripts/` | Repo tooling: todo board check, doc-index check, worktree helpers, and `extract-webllm-outputs.mjs`, which fills `test/fixtures/` |
| `.github/` | Workflows, dependabot, PR and issue templates |
| `.agents/skills/` | Skills; `.claude/skills` symlinks here |

## One home per concept

- One home per concept: search before writing a helper or a doc.
- A new top-level folder needs a row here and, if it is a design choice, an ADR.
