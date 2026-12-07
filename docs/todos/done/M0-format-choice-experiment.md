# M0: Separate format from forced choice on buildanagent's existing spike

| Field | Value |
|---|---|
| ID | `M0` |
| Status | `done` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D5, §5 |
| Depends on | S1 |
| ADRs | None |
| Branch | `docs/m0-format-choice` |
| PR title | `docs(research): run the format-by-choice 2x2 on the existing spike` |
| Size | M |
| PR | #14 |

## Goal

Before this repo builds any handler, answer the question that decides how many it needs: when a small model fails to call a tool, is the prompt format to blame or the forced choice? Run a 2×2 (JSON envelope or native format, crossed with a lazy trigger or a forced call-or-answer choice) on Qwen3.5 2B, MiniCPM5 2B and SmolLM3 3B, using buildanagent's existing spike harness, which already has both bridges and the classifier.

## Context

- [Report, open question 5 and measurement 2](../../research/open-model-tool-calling/README.md#measurements-still-needed): the native bridge's results confound format and forced choice.
- buildanagent's `apps/manual/scripts/tool-calling-spike.mjs` already runs `--bridges manual` and `--bridges native` with the Hermes forced choice; the lazy-trigger native mode exists for Qwen3.5 and MiniCPM5 (T81h).
- The repo's `building-a-workflow-with-a-model` practice: fix each hypothesis and its decision rule before the run.

## Scope

**In scope:**

- `docs/research/format-choice-experiment/hypotheses.md`, committed **before** any run: for each model, the expected direction of each factor, the pass rule (a cell passes at 80% or more of its 95 runs, with a 95% Wilson interval reported) and what each outcome means for plan D4, D5 and §5.
- The runs: for each model and cell, one 19-run screen; full 95-run runs for every cell that screens at 16 of 19 or more, and for all four cells of the model whose four screens spread widest.
- Any spike changes needed to add the missing cells (envelope with a lazy trigger; native with no forced choice) go in a buildanagent branch the owner approves, or in `spikes/format-choice/` here as a copy, whichever the owner prefers.
- `docs/research/format-choice-experiment/README.md`: results, intervals, and a recommendation on which handlers 0.1 and 0.2 need.

**Out of scope** (name the todo that covers it):

- Any library code in `src/` (B-todos).

## Target files

| File | Change |
|---|---|
| `docs/research/format-choice-experiment/hypotheses.md` | (new) committed before the runs |
| `docs/research/format-choice-experiment/README.md` | (new) results and recommendation |
| `docs/research/format-choice-experiment/results/*.jsonl` | (new) raw results |
| `docs/research/README.md` | add the row |
| `docs/plans/build-the-bridge.md` | update D5 and §5 from the outcome |

## Owner decisions (2026-12-06)

Asked in the session: where the two missing cells' spike changes live, and whether the runs may use this Mac's GPU.

- **Where the spike changes live.** The owner chose "buildanagent branch (Recommended)". My reading: the cells go on a branch in buildanagent beside the spike they extend, and the hypotheses, raw results and report land here.
- **Downloads and machine time.** The owner chose "Yes, run it (Recommended)". My reading: I may run all the screens and the full runs that the rule calls for, in a headed Chrome with WebGPU on the owner's Mac. The models are public, nothing is paid and no key is used.

## Steps

- [x] Ask the owner where the spike changes live and get their typed yes for the downloads and machine time.
- [x] Write and commit the hypotheses.
- [x] Add the two missing cells to the spike, with offline tests in the spike's own suite.
- [x] Run the screens, then the full runs the rule calls for.
- [x] Write the report with Wilson intervals; propose plan changes.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A cell fails to start (`GrammarMatcherInitError`) | recorded as the cell's result with the error, not skipped |
| A repeated screen of one cell differs from the first by more than 4 of 19 | both reported; the cell gets a full run |
| Result contradicts the hypothesis | reported as such; hypotheses are never edited after the first run |

## Acceptance criteria

The hypotheses commit predates every result commit; every cell has at least a screen; the report states, with intervals, whether format, forced choice, both or neither moved the pass rate, and which handlers the plan keeps for 0.1.

## Tests

The spike changes carry offline tests; the browser runs are manual.

## Verification

```sh
node apps/manual/scripts/tool-calling-spike.mjs --model <id> --bridges <manual|native> --runs <1|5>   # owner, in buildanagent
make check
make test
```

## Docs to update

The research index, plan D5 and §5.

## Risks and open questions

Needs the owner's machine and a decision on where the spike changes live. If MiniCPM5's or Qwen3.5's grammar fails to start, that cell's answer is the failure itself.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record (2026-12-07)

**Outcome:** the forced choice moved no model. The format moved two: the envelope beat the native format on Qwen3.5 2B under a forced choice (40% against 15% of 95 runs, with non-overlapping Wilson intervals), and MiniCPM5 2B's native pairs led at screen level only. No pair passed; the best full run reached 40%. The plan keeps 0.1 as written, keeps B6 and B7 in 0.2, and keeps D5's lazy native strategy. The [report](../../research/format-choice-experiment/README.md) has every rate and interval.

**What was built:**
- `docs/research/format-choice-experiment/hypotheses.md`, committed in `7760ddd` before any run. Its only later change is the link to this todo, which moved from `ongoing/` to `done/`.
- The two missing cells, on buildanagent's spike, as owner-approved branch `todo/T95-format-choice-cells` (buildanagent PR #589): `--choice forced|lazy` gives all 12 model-cell pairs one command each. SmolLM3 gains an envelope cell, framed the way its WebLLM build frames prompts. Offline tests cover each new constraint and parser, and pin the earlier Hermes constraint byte for byte.
- 12 screens of 19 runs, and full runs of 95 for Qwen3.5's four pairs, the model whose screens spread widest. Raw results are in `results/`, one JSON line per run.
- The report, a research index row, and plan D5 and §5.

**Changes from the Scope sketch:**
- The cells came out as 12 pairs, not 3 × 4 new cells: five pairs already existed in the spike, and seven were new.
- Fourteen screen runs were set aside as harness failures and rerun, each with its reason, in `results/excluded/`. The report shows why the first of six `GrammarMatcherInitError` runs was probably the pair's own; counting it changes no decision.
- The hypotheses' outcome rules have a gap: none covers one model with a screen-level native lead while another favours the envelope. The report says so, and reads it as no change to the plan.

**Checked:** each rate and interval was computed from the JSONL files. The hypotheses commit predates every result commit. **Reviews:** two code-review rounds and a readability review on buildanagent PR #589, with every finding fixed or explained there. A writing review of the hypotheses before the run, and of this report and the plan change.

**Still open:** merging buildanagent PR #589 is the owner's call. The runs used worktrees pinned at `e69319ad` and `3ac69340`, so the results do not depend on it.
