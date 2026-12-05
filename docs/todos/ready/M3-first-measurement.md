# M3: Measure the first models and run the format-by-choice comparison

| Field | Value |
|---|---|
| ID | `M3` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D5, §6 |
| Depends on | M2 |
| ADRs | None |
| Branch | `docs/m3-first-measurement` |
| PR title | `docs(results): measure Qwen3 and the format-by-choice comparison` |
| Size | M |
| PR | — |

## Goal

Produce the first published results: full runs of Qwen3 1.7B and 4B on the envelope (to show the new architecture reproduces buildanagent's results), then the 2×2 that the research could not separate: native format or envelope, crossed with a lazy constraint or a forced choice, on Qwen3.5 2B, MiniCPM5 2B and SmolLM3 3B. Then screen Ministral 3 3B and LFM2.5 1.2B in their own formats.

## Context

- [Report, measurements still needed, items 1–3](../../research/open-model-tool-calling/README.md#measurements-still-needed).
- buildanagent's SmolLM3 screen (14 of 19) overstated its full run (54 of 95), so only full runs decide.

## Scope

**In scope:**

- Full runs (5 × 20 cases) for each cell, with grammar timings recorded.
- `docs/research/first-measurement/README.md`: results, the 2×2 table, what it says about format against forced choice, and the registry changes it supports.
- Registry updates: each measured model's `measured` field and default strategy.

**Out of scope** (name the todo that covers it):

- Engines other than WebLLM, other machines (later todos).

## Target files

| File | Change |
|---|---|
| `measure/results/*.jsonl` | (new) results |
| `docs/reference/model-results.md` | regenerated |
| `docs/research/first-measurement/README.md` | (new) |
| `src/registry-data.ts` | measured fields and default strategies |
| `docs/research/README.md` | add the row |

## Steps

- [ ] Get the owner's typed yes for the downloads and machine time; record it in the PR.
- [ ] Run Qwen3 1.7B and 4B on the envelope.
- [ ] Run the 2×2 on the three models.
- [ ] Screen Ministral 3 and LFM2.5 in their formats; full-run any that reaches 16 of 20.
- [ ] Write the report and update the registry.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A cell fails to start (`grammar-init`) | recorded as a cell result, not skipped |
| Results differ by more than 10 points between two repeats of one cell | report says so and gives both |

## Acceptance criteria

The table lists at least six models with full runs, and the report states which of format or forced choice moved the pass rate, with numbers.

## Tests

None new; the harness's tests cover the code.

## Verification

```sh
pnpm tsx measure/run.ts --model <id> --strategy <envelope|native> --runs 5   # owner
pnpm tsx measure/table.ts
make check
make test
```

## Docs to update

The results table, the research index, the registry, and plan §6 if the outcome changes D5.

## Risks and open questions

Machine time is long; split the todo into M3a and M3b if it exceeds one PR's worth.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
