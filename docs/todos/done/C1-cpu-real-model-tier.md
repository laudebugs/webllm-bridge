# C1: Run real open models on CPU in CI on every pull request

| Field | Value |
|---|---|
| ID | `C1` |
| Status | `done` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D14 |
| Depends on | S3, B1 |
| ADRs | [0003](../../decisions/0003-cpu-engine-for-real-model-tests.md) |
| Branch | `ci/c1-cpu-real-model-tier` |
| PR title | `ci(test): add the CPU real-model test tier` |
| Size | M |
| PR | [#12](https://github.com/laudebugs/webllm-bridge/pull/12) |

## Goal

Add the CPU test tier. It has an `Engine` over the pinned `llama-server` that ADR 0003 chose, a model store that downloads and verifies pinned files at the start of each job, a `test:real` suite that every handler and strategy adds cases to, and a record mode that writes real outputs as fixtures for the offline tests.

## Context

- Plan D14, S3's report and [ADR 0003](../../decisions/0003-cpu-engine-for-real-model-tests.md), which fixes the engine, its pin, the prompt rule and the budget.
- The `Engine` interface from B1; this engine is test-only and lives outside `src/`.

## Scope

**In scope:**

- `test/real/engine-cpu.ts`: an `Engine` over `llama-server`, raw-prompt only, with a per-call timeout. It posts to `/completion` with `temperature` 0, `repeat_penalty` 1, `cache_prompt` false and a cap of 64 new tokens. It sends the rendered prompt as the token ids from `/tokenize` (`parse_special` on, `add_special` false), never as a string, so the server adds no second BOS. On every response it compares `timings.prompt_n` with the rendered prompt's token count and fails on a mismatch.
- `test/real/models.json`: the llama.cpp build tag b12359 with the SHA-256 of each tarball (`llama-b12359-bin-ubuntu-x64.tar.gz` for CI, `llama-b12359-bin-macos-arm64.tar.gz` for the owner's Mac), and each CI model's pinned GGUF Q4_K_M repo, revision, file, SHA-256 and licence. The downloader refuses any file whose hash differs. The ADR records the Ubuntu hash measured on 6 December 2026; C1 recomputes it before pinning.
- `test/real/*.real.test.ts` run by `make test-real` (Vitest project `real`), never by `make test`.
- CI job `real-models` on every PR: downloads the pinned tarball and models with hash checks, runs `make test-real` under the time cap below, and is part of the `gate`. It keeps no model cache: ADR 0003 measured the five GGUF downloads at 12.2 seconds, faster than restoring a 5.8 GB cache of GGUF and ONNX files (60 to 107 seconds). Fork PRs run it too, since it holds no secret.
- Record mode: `make test-real RECORD=1` writes each raw output to `test/fixtures/outputs/<family>/<model>/<case>.json` with model, revision, engine, llama.cpp build tag, version, runner CPU model and date. Offline tests may use only recorded outputs as model output (plan D14); synthetic strings are allowed only for stream-splitting and malformed-input cases and carry `synthetic: true`.
- Assertions on parsed structure (tool name and arguments), never on exact text, because the same build gave different text on different CPUs. Cases whose output is too much for the model's size, such as Llama 3.2 1B's `answer` case, record real replies as fixtures and do not gate a pull request until the handler decides what to accept.
- Budget: the per-PR `real-models` job budgets ten minutes (600 seconds) of job time, which is the basis of the report's figure of about 170 cases on the public repository's 4-vCPU runner. When the job runs past the cap, it fails with a message naming the cap and the runner's CPU, so a slow CPU draw does not end as an unexplained timeout. The workflow's `timeout-minutes` is 12, a little above the cap, as the hard stop. If the repository goes private again, plan about 100 cases per job, the figure for the 2-vCPU private-repository runner.
- The pin policy: a newer llama.cpp tag replaces b12359 only once it is at least a week old, and each update reruns the test tier. An update must recheck the `/completion` route, which v1.0.0 labels legacy; the server also serves `/completions` and `/v1/completions`.
- The prompt rule: tests render prompts through our handlers, compare rendered prompts as text and not as token ids, and fix the date for templates that print one (Llama 3.2's does). The hand-written smoke test below predates the handlers, so it moves onto them when they land.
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

- [x] Write the engine and the model store, which downloads the tarball and models with hash checks and checks `prompt_n` on every response.
- [x] Add the Vitest project, the Make target and record mode.
- [x] Add the CI job with the per-job time cap; run it on a PR and record its download time, run time and runner CPU in the PR.
- [x] Check that llama.cpp loads each family's GGUF before its cases join the set. A family whose GGUF llama.cpp cannot load runs only in C2's WebGPU tier. The spike did not load MiniCPM5, Gemma 4 or Granite 4.
- [x] Write the smoke test.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Model file hash mismatch | test run fails before loading, naming the file |
| Hugging Face download fails | the job fails, naming the file |
| Hugging Face download runs slow | the job time cap catches it (see the next row) |
| A template prints a date and the render does not fix it | the prompt changes from day to day, so the test fixes the date before it renders |
| Rendered prompt's token count differs from `timings.prompt_n` | the case fails, naming both counts |
| Job exceeds its time cap (600 seconds of job time) | the job fails with a message naming the cap and the runner's CPU |
| Model call exceeds its timeout | the case fails with `timeout`, the suite continues |
| Record mode on a case that already has a fixture | overwrites only with `RECORD=force` |

## Acceptance criteria

The `real-models` job is in the gate and the smoke test passes on Qwen3 0.6B. C1 ships few cases, so the budget criterion is a projection: the job's measured fixed cost plus its per-case time, both recorded in the PR, project to about 170 cases within the ten-minute cap, with generation capped at 64 tokens.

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

Hosted-runner speed varies; keep the per-PR set within ADR 0003's budget and move slower models to C2's nightly run. Add a model cache only if Hugging Face downloads prove slow or unreliable; the single afternoon of measurements could not test that. The budget rests on two short cases per model, so measure the first run's longer handler prompts before the case count is final.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record (2026-12-06)

**Outcome:** the CPU real-model tier runs on every pull request. The `real-models` job downloads llama.cpp b12359 and five pinned GGUF models with hash checks, loads all five, and passes the Qwen3 0.6B smoke test, in about 20 seconds of job time.

**What was built:**
- `test/real/engine-cpu.ts`: `LlamaServerEngine`, an `Engine` over one llama-server process per model, as ADR 0003 specifies. It sends `/tokenize` ids, checks `prompt_n` on every response, times out each call, and reports a server that exits mid-run with its exit code and stderr.
- `test/real/models.json`, `model-store.ts` and `global-setup.ts`: the pins and their downloader. The Ubuntu tarball hash, recomputed on 2026-12-06, matches the ADR; the macOS arm64 tarball is pinned too. The models are the five the spike ran.
- `test/real/record.ts`: record mode, `RECORD=1` for new fixtures and `RECORD=force` to overwrite.
- `test/real/smoke.real.test.ts` and `load.real.test.ts`: the smoke test, and a check that every pinned model loads and generates.
- Offline tests in the `unit` project: the downloader against a loopback server, record mode in a temporary folder, and the engine against `fake-llama-server.mjs`, covering timeout, abort, `prompt_n` mismatch, length and a missing binary.
- The `real-models` CI job in the gate, with a 600-second time budget enforced by `timeout -k 30` and a message naming the budget and CPU.

**Measured on this PR:**

| Run | Runner CPU | Download and verify | Smoke case | Five loads | Job |
|---|---|---|---|---|---|
| 47677650415 | AMD EPYC 9V74, 4 vCPUs | 6.0 s | 1.15 s | (not yet run) | 16 s |
| 47678196952 | Intel Xeon 6975P-C, 4 vCPUs | 4.8 s | 1.38 s | 4.2 s | 20 s |

The fixed cost, including checkout, install, downloads and five loads, is about 20 seconds. That leaves about 580 seconds for cases. At the slowest llama-server mean the spike measured, 3.3 seconds per case, about 175 cases fit; at the 1.4 seconds measured here, about 410. Both projections assume short cases at the 64-token cap, so handler prompts must be measured as they land.

**Changes from the Scope sketch:**
- The smoke test asserts the call's structure: the name is `get_weather`, and `city` matches /paris/i.
- The job runs on docs-only pull requests too, as the Scope says, rather than following the `code` job's path filter.
- A timeout fails as `BridgeError` kind `engine` with a message starting `timeout:`, because `BridgeErrorKind` has no timeout kind.

**Left for later todos:**
- Fixing the date in templates that print one waits for the handlers to render prompts (B3 onward); the hand-written smoke prompt prints no date.
- No case is record-only yet, so nothing marks a case as non-gating. The first handler with such a case adds the marker.
- MiniCPM5, Gemma 4 and Granite 4 are not pinned. Each joins the set when its handler adds cases and the load check passes.
- The time budget does not cover `make install`; a hung install stops at the 12-minute hard stop.
- Running llama-server on the owner's Mac was not tried, because the session's permission check denied running the downloaded binary. CI is the only place the tier has run.

**Reviews:** readability, 6 findings, 4 nits and 3 possible bugs, all fixed. `/code-review` high: spec 5 missing, 4 scope and 5 wrong; standards 4 hard and 10 judgement calls. Fixed, or explained above. The second review found 4 nits, all fixed. `/writing-review`: 8 findings, all fixed.
