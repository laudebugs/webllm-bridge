# M3b: Measure the 0.1 models and publish the first table

| Field | Value |
|---|---|
| ID | `M3b` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §1, §4 D5, D10 |
| Depends on | M3a |
| ADRs | None |
| Branch | `docs/m3b-first-model-table` |
| PR title | `docs(results): measure the 0.1 models` |
| Size | M |
| PR | — |

## Goal

Fill the results table for 0.1: full runs for each model in the 0.1 registry on its default strategy (models whose native handler comes in 0.2, such as Qwen3.5 2B, run on the JSON envelope), and on the other strategy wherever M0 said the choice is close. Use the hypotheses-first rule.

## Context

- M0's report decides which strategies each model gets.
- Plan §1: 0.1 needs at least six models measured the same way.
- Plan §6: the time-to-first-token by turn shows whether resending the conversation each turn makes multi-turn agents too slow.

## Scope

**In scope:**

- `docs/research/first-model-table/hypotheses.md`, committed before the runs.
- Full runs for Qwen3 0.6B, Qwen2.5 1.5B and 3B, SmolLM3 3B, Hermes-3-Llama-3.2-3B, Llama 3.2 3B, Gemma 3 1B, LFM2.5 1.2B, Qwen3.5 2B, MiniCPM5 2B and Ministral 3 3B, plus the Qwen3 rows from M3a.
- A section on per-turn timing and the context window.

**Out of scope** (name the todo that covers it):

- Engines other than WebLLM.

## Target files

| File | Change |
|---|---|
| `docs/research/first-model-table/hypotheses.md` | (new) before the runs |
| `docs/research/first-model-table/README.md` | (new) |
| `measure/results/*.jsonl` | (new) |
| `docs/reference/model-results.md` | regenerated |
| `src/registry-data.ts` | measured fields and default strategies |
| `docs/research/README.md` | add the rows for M3a and M3b |

## Steps

- [ ] Get the owner's typed yes for downloads and machine time.
- [ ] Commit the hypotheses.
- [ ] Screen each model; full-run every model (screens only decide order, not inclusion, for 0.1 models).
- [ ] Write the report; update the registry and the table.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A model fails to load | recorded as a row with the error |
| Two strategies within each other's intervals | default stays the envelope, and the report says the difference is not resolved |

## Acceptance criteria

The table lists at least six models with full runs and intervals; the registry's defaults follow the results.

## Tests

None new.

## Verification

```sh
pnpm tsx measure/run.ts --model <id> --strategy <envelope|native> --runs 5 --hypotheses docs/research/first-model-table/hypotheses.md   # owner
pnpm tsx measure/table.ts
make check
make test
```

## Docs to update

The results table, the research index, the registry, and plan §6 if the outcome changes D5.

## Risks and open questions

Long machine time; split further by model family if it exceeds one PR.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
