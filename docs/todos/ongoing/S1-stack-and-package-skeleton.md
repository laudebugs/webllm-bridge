# S1: Record the stack and set up the package skeleton

| Field | Value |
|---|---|
| ID | `S1` |
| Status | `ongoing` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D9 |
| Depends on | None |
| ADRs | 0002 (new) |
| Branch | `chore/s1-stack-skeleton` |
| PR title | `chore: set up the TypeScript package skeleton and CI` |
| Size | S |
| PR | — |

## Goal

The repository builds, type-checks, lints and tests an empty `webllm-bridge` package, and CI runs exactly what `make check` and `make test` run. ADR 0002 records the stack.

## Context

- Plan D9 chooses TypeScript, ESM, pnpm, Vitest, Biome and Node 22, matching buildanagent so its code moves with little change.
- The scaffold's `Makefile` stubs `check-code`, `test` and `fmt`, and `.github/workflows/ci.yml` keeps one aggregate `gate` job ([docs/agents/ci-and-release.md](../../agents/ci-and-release.md)).

## Scope

**In scope:**

- `docs/decisions/0002-typescript-esm-package.md` (Status: Proposed) and its row in the decisions index.
- `package.json` (name `webllm-bridge`, `type: module`, `sideEffects: false`, `exports` for `.` and `./ai-sdk`, `packageManager` pinned to the pnpm version installed, `engines.node` `>=22`), `pnpm-lock.yaml`, `.npmrc` with `save-exact=true`, `.nvmrc` = 22.
- `tsconfig.json` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `lib` `ES2024` + `DOM` + `WebWorker`), `tsconfig.build.json` writing `dist/`.
- `biome.json` (2-space indent, double quotes, 120 columns), `vitest.config.ts`.
- `src/index.ts` exporting nothing but a `VERSION` constant, and one test for it.
- `Makefile`: `check-code` = typecheck + `biome check`; `test` = `vitest run`; `fmt` = `biome format --write`.
- CI: Node and pnpm setup before the existing steps; the `gate` job stays the one required check.

**Out of scope** (name the todo that covers it):

- `@mlc-ai/web-llm` as a peer dependency (B9).
- Publishing and Changesets (R1).

## Target files

| File | Change |
|---|---|
| `docs/decisions/0002-typescript-esm-package.md` | (new) the stack ADR |
| `docs/decisions/README.md` | add the ADR row |
| `package.json` | (new) |
| `tsconfig.json, tsconfig.build.json` | (new) |
| `biome.json, vitest.config.ts` | (new) |
| `src/index.ts, test/index.test.ts` | (new) the empty package and one test |
| `Makefile` | fill in `check-code`, `test`, `fmt` |
| `.github/workflows/ci.yml` | install Node 22 and pnpm; run `make check` and `make test` |
| `docs/agents/commands.md, docs/agents/layout.md` | document the commands and the `src/`, `test/` folders |
| `AGENTS.md` | add `src/` and `test/` to the layout block |

## Steps

- [ ] Write ADR 0002 from plan D9 with the alternatives (Bun, Jest, ESLint+Prettier) and why they lost.
- [ ] Pick dependency versions at least one week old; pin them exactly.
- [ ] Add the config files and the empty package; run `pnpm install`.
- [ ] Fill the Makefile targets and the CI setup steps; push and confirm the `gate` job passes.
- [ ] Update `docs/agents/commands.md`, `layout.md` and the layout block in `AGENTS.md`.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `make check` on a clean clone after `pnpm install` | passes |
| A type error in `src/` | `make check` fails |
| A Biome violation | `make check` fails |
| A failing test | `make test` fails and CI's `gate` is red |

## Acceptance criteria

CI's `gate` job is green on the PR. The four edge cases were each shown failing locally and the PR description records it. ADR 0002 is listed in the index.

## Tests

One Vitest test in `test/index.test.ts`.

## Verification

```sh
pnpm install
make check
make test
```

## Docs to update

ADR 0002, `docs/decisions/README.md`, `docs/agents/commands.md`, `docs/agents/layout.md`, `AGENTS.md`.

## Risks and open questions

None beyond choosing versions old enough under the one-week rule.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
