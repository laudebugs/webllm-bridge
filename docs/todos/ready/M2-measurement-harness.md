# M2: Build a measurement harness that runs a tool-calling suite in Chrome

| Field | Value |
|---|---|
| ID | `M2` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D1, D10 |
| Depends on | B10, B12 |
| ADRs | None |
| Branch | `feat/m2-measurement-harness` |
| PR title | `feat(measure): add the browser measurement harness` |
| Size | M |
| PR | — |

## Goal

A model's place in the results table must come from a repeatable run. This todo builds a harness that drives Chrome with WebGPU through Playwright, runs a fixed tool-calling suite against a model through `createFetch()` and the `openai` client, classifies each run, and writes JSONL results that a script turns into `docs/reference/model-results.md`.

## Context

- Plan D1 and D10.
- buildanagent's harness (19 listings × 5 runs, classifier, memory guard) is tied to its SDK; copy its shape, not its files.
- BFCL's categories (simple, multiple, parallel, irrelevance, multi-turn) give the suite's shape ([report](../../research/open-model-tool-calling/README.md#constrained-decoding-helps-format-but-can-cost-accuracy-and-small-model-evidence-is-thin)).

## Scope

**In scope:**

- `measure/suite/`: 20 cases, 4 each of simple (one tool), multiple (pick one of 4–6 tools), parallel (two independent calls), no-tool (tools offered, answer expected) and multi-turn (call, result, second call, answer), each with a checker.
- `measure/run.ts`: `--model`, `--strategy`, `--runs` (default 5), `--screen` (1 run), writes `measure/results/<date>-<model>-<strategy>.jsonl` with setup (WebLLM version, browser, GPU adapter info, suite version).
- Classes: `pass`, `no-tool-call`, `wrong-tool`, `bad-arguments`, `unparseable`, `extra-call`, `timeout`, `engine-error`.
- `measure/table.ts`: builds `docs/reference/model-results.md` from the JSONL files.
- The harness refuses to start a download until the operator types the model id, so no run spends bandwidth by accident.

**Out of scope** (name the todo that covers it):

- Running the measurements (M3).

## Target files

| File | Change |
|---|---|
| `measure/suite/*.ts` | (new) |
| `measure/run.ts` | (new) |
| `measure/page/` | (new) the page Playwright loads |
| `measure/table.ts` | (new) |
| `docs/reference/model-results.md` | (new) generated, empty table |
| `docs/agents/commands.md` | how to run a measurement |

## Steps

- [ ] Write the suite and its checkers; test each checker offline with the fake engine.
- [ ] Write the page and the Playwright runner with a per-run timeout.
- [ ] Write the classifier and the table builder.
- [ ] Do one screen on Qwen3 1.7B on the owner's machine to prove the harness, and commit that result.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Model answers a no-tool case with a call | `extra-call` |
| Run exceeds the timeout | `timeout`; the engine is reloaded before the next run |
| Browser without WebGPU | harness stops with `no-webgpu` before downloading |

## Acceptance criteria

The suite's checkers pass offline, and one owner-run screen of Qwen3 1.7B is committed with its JSONL and the generated table.

## Tests

Vitest for the checkers and the table builder; the browser run is manual.

## Verification

```sh
pnpm tsx measure/run.ts --model Qwen3-1.7B-q4f16_1-MLC --screen   # owner
make check
make test
```

## Docs to update

`docs/agents/commands.md`, `docs/reference/README.md`.

## Risks and open questions

The suite differs from buildanagent's 19 listings, so its numbers are not directly comparable; M3 reruns Qwen3 to rebase.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
