# C1: Run real open models on CPU in CI on every pull request

| Field | Value |
|---|---|
| ID | `C1` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D14 |
| Depends on | S3, B1 |
| ADRs | None |
| Branch | `ci/c1-cpu-real-model-tier` |
| PR title | `ci(test): add the CPU real-model test tier` |
| Size | M |
| PR | — |

## Goal

Add the CPU test tier: an `Engine` implementation over the engine S3 chose, a cached model store for CI, a `test:real` suite that every handler and strategy adds cases to, and a record mode that writes real outputs as fixtures for the offline tests.

## Context

- Plan D14 and S3's report.
- The `Engine` interface from B1; this engine is test-only and lives outside `src/`.

## Scope

**In scope:**

- `test/real/engine-cpu.ts`: an `Engine` over S3's engine, raw-prompt only, greedy, with a per-call timeout.
- `test/real/models.json`: each CI model's GGUF (or ONNX) repo, revision, file, SHA-256 and licence; downloads are checked against the hash.
- `test/real/*.real.test.ts` run by `make test-real` (Vitest project `real`), never by `make test`.
- CI job `real-models` on every PR: restores the model cache keyed by `models.json`, runs `make test-real`, and is part of the `gate`. Fork PRs run it too, since it holds no secret.
- Record mode: `make test-real RECORD=1` writes each raw output to `test/fixtures/outputs/<family>/<model>/<case>.json` with model, revision, engine, version and date. Offline tests may use only recorded outputs as model output (plan D14); synthetic strings are allowed only for stream-splitting and malformed-input cases and carry `synthetic: true`.
- A first real test: one hand-written hermes-json prompt to Qwen3 0.6B asking for one call, asserting the reply contains a `<tool_call>` block whose JSON parses.

**Out of scope** (name the todo that covers it):

- Handler-specific real cases (each handler todo adds its own).
- WebLLM tests (C2).

## Target files

| File | Change |
|---|---|
| `test/real/engine-cpu.ts` | (new) |
| `test/real/models.json` | (new) |
| `test/real/smoke.real.test.ts` | (new) |
| `vitest.config.ts` | add the `real` project |
| `Makefile` | add `test-real` |
| `.github/workflows/ci.yml` | add the `real-models` job to the gate |
| `docs/agents/commands.md` | document `make test-real` and record mode |

## Steps

- [ ] Write the engine and model store with hash checks.
- [ ] Add the Vitest project, the Make target and record mode.
- [ ] Add the CI job with the model cache; confirm a cold and a warm run on a PR and record both times in the PR.
- [ ] Write the smoke test.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Model file hash mismatch | test run fails before loading, naming the file |
| Cache miss in CI | downloads, verifies, saves the cache |
| Model call exceeds its timeout | the case fails with `timeout`, the suite continues |
| Record mode on a case that already has a fixture | overwrites only with `RECORD=force` |

## Acceptance criteria

The `real-models` job is in the gate, its warm run fits S3's budget, and the smoke test passes on Qwen3 0.6B.

## Tests

The smoke test; each later handler todo adds cases.

## Verification

```sh
make test-real
make check
make test
```

## Docs to update

`docs/agents/commands.md`, `docs/agents/ci-and-release.md`.

## Risks and open questions

Hosted-runner speed varies; keep the per-PR set within S3's budget and move slower models to C2's nightly run.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
