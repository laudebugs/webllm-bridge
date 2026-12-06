# M3a: Reproduce buildanagent's Qwen3 results through the new bridge

| Field | Value |
|---|---|
| ID | `M3a` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §1, §4 D10 |
| Depends on | M2 |
| ADRs | None |
| Branch | `docs/m3a-qwen3-reproduction` |
| PR title | `docs(results): reproduce Qwen3 on both suites and a second machine` |
| Size | M |
| PR | — |

## Goal

Show that the new architecture keeps what worked: full runs of Qwen3 1.7B and 4B on the envelope, on both this repo's suite and buildanagent's 19-listing harness with `createFetch()` plugged in as its transport, so the reproduction compares like with like. Repeat Qwen3 1.7B on a second machine with an integrated GPU.

## Context

- buildanagent: Qwen3 1.7B finished 94 of 95, 4B 81 of 95 on the manual bridge (buildanagent `docs/research/book/tool-calling-on-small-browser-models.md`).
- buildanagent's listings call the model through its gateway's `openaiChat()` with a `transport`, so `createFetch()` can replace the shim there without changing the listings.
- All evidence so far comes from one M1 Pro and one Chrome version.

## Scope

**In scope:**

- `docs/research/qwen3-reproduction/hypotheses.md`, committed before the runs.
- Full runs: 2 models × 2 suites on the owner's main machine; Qwen3 1.7B on this repo's suite on a second machine.
- Report with intervals and per-turn timing.

**Out of scope** (name the todo that covers it):

- Other models (M3b).

## Target files

| File | Change |
|---|---|
| `docs/research/qwen3-reproduction/hypotheses.md` | (new) before the runs |
| `docs/research/qwen3-reproduction/README.md` | (new) |
| `measure/results/*.jsonl` | (new) |
| `docs/reference/model-results.md` | regenerated |
| `src/registry-data.ts` | measured fields for Qwen3 |

## Steps

- [ ] Get the owner's typed yes for downloads and machine time, and for which second machine to use.
- [ ] Commit the hypotheses.
- [ ] Run the four main-machine full runs and the second-machine run.
- [ ] Write the report; update the registry.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Result below buildanagent's by more than the interval | reported as a regression with the diff between the bridges named |
| Second machine lacks WebGPU features | recorded as `no-webgpu` or `engine-error`, and the report says which |

## Acceptance criteria

Both models have full runs on both suites; the report says, with intervals, whether the reproduction holds.

## Tests

None new.

## Verification

```sh
pnpm tsx measure/run.ts --model <id> --strategy envelope --runs 5 --hypotheses docs/research/qwen3-reproduction/hypotheses.md   # owner
make check
make test
```

## Docs to update

The results table, the research index, the registry.

## Risks and open questions

Needs the owner's machines.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
