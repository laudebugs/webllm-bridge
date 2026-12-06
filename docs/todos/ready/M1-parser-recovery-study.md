# M1: Measure how many recorded failures the new parsers recover

| Field | Value |
|---|---|
| ID | `M1` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §6, report measurement 4 |
| Depends on | B4, B5a |
| ADRs | None |
| Branch | `docs/m1-parser-recovery` |
| PR title | `docs(research): measure parser recovery on recorded outputs` |
| Size | S |
| PR | — |

## Goal

buildanagent recorded 1,439 runs with each raw model output. This todo replays every `no-tool-call` and `unparseable-call` failure through the envelope's and hermes-json's tolerant parsers, offline, and reports how many would have become valid calls under plan D12's guard. B6 reruns the script for qwen-xml outputs.

## Context

- [Report, measurements still needed, item 4](../../research/open-model-tool-calling/README.md#measurements-still-needed).
- Six of SmolLM3's 25 `no-tool-call` outputs were a bare `{"name","arguments"}` object.
- Results are in buildanagent `docs/research/book/tool-calling-spike-run/*.jsonl` (CC BY 4.0 as documentation; cite, and copy the raw outputs only as test data with attribution).

## Scope

**In scope:**

- `scripts/parser-recovery.ts`: reads the JSONL files, picks failures, runs the matching parser and records the result.
- `docs/research/parser-recovery/README.md` with a table per model and failure class: total, recovered, recovered-but-wrong-tool, recovered-but-bad-arguments, still failing.

**Out of scope** (name the todo that covers it):

- Re-running models (M3a, M3b).

## Target files

| File | Change |
|---|---|
| `scripts/parser-recovery.ts` | (new) |
| `docs/research/parser-recovery/README.md` | (new) report |
| `docs/research/parser-recovery/results.json` | (new) |
| `docs/research/README.md` | add the row |

## Steps

- [ ] Copy the JSONL files into `test/fixtures/recorded/` with an attribution note.
- [ ] Write the script.
- [ ] Run it and write the report.
- [ ] Count a recovered call that targets the wrong tool or fails B8b's validation as a failure.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Output that is prose mentioning a tool name | still failing |
| Envelope answer whose text contains a JSON call | reported separately as a judgement call |

## Acceptance criteria

The report gives exact counts per model and class, and says which parser rules recovered them.

## Tests

One Vitest test that runs the script on a small fixture.

## Verification

```sh
pnpm tsx scripts/parser-recovery.ts
make check
make test
```

## Docs to update

The research index.

## Risks and open questions

Recovering a call is not the same as finishing a run; the report says so.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
