# Layout

<!-- FILL IN per project. One line per top-level path: what it is, who owns it, which ADR explains it. Keep the long explanations in each folder's own README. -->

| Path | What it holds |
|---|---|
| `src/` | The library's source; browser and Worker code only, no Node APIs ([ADR 0002](../decisions/0002-typescript-esm-package-on-pnpm.md)) |
| `src/testing/` | Test helpers published as `webllm-bridge/testing`, such as `FakeEngine`; browser-safe like the rest of `src/` |
| `test/` | Vitest tests and Node-only test helpers; `test/tsconfig.json` adds Node types |
| `dist/` | Build output from `make build`; not committed |
| `docs/` | Everything written down; see [docs/README.md](../README.md) |
| `spikes/` | Throwaway measurement projects, one folder each with its own pnpm root and results; never imported by `src/` |
| `scripts/` | Repo tooling: todo board check, doc-index check, worktree helpers |
| `.github/` | Workflows, dependabot, PR and issue templates |
| `.agents/skills/` | Skills; `.claude/skills` symlinks here |

## One home per concept

- One home per concept: search before writing a helper or a doc.
- A new top-level folder needs a row here and, if it is a design choice, an ADR.
