# B2: Define the handler contract and the streaming parser utilities

| Field | Value |
|---|---|
| ID | `B2` |
| Status | `ongoing` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D4 |
| Depends on | B1 |
| ADRs | None |
| Branch | `feat/b2-handler-contract` |
| PR title | `feat(core): add the format handler contract and streaming parser` |
| Size | M |
| PR | — |

## Goal

A format handler is a small object with `render`, `createParser`, `constraint`, `thinking` and `resultTurn` parts (plan D4). This todo defines that contract and the shared streaming machinery every handler uses: holding back a partial opener such as `<tool_call` so it never leaks into `content`, and splitting reasoning off before tool parsing.

## Context

- [Report, prior art](../../research/open-model-tool-calling/README.md#llamacpp-vllm-and-ollama-already-solved-the-per-family-registry): Ollama's parser interface (`Init`, streaming `Add`, preserved tokens) is the model to copy.
- buildanagent's `reasoning.ts` handles only a leading `<think>` block; the research lists `<think>`, Gemma 4's `<|think|>` and Granite's `thinking` switch ([notes/tool-call-formats.md](../../research/open-model-tool-calling/notes/tool-call-formats.md)).

## Scope

**In scope:**

- `src/handlers/types.ts`: `FormatHandler` with `id`, `render(input: RenderInput): EngineMessages | string`, `createParser(tools): StreamParser`, `constraint(tools, choice): Constraint | undefined`, `thinking: ThinkingSpec`, `resultTurn: 'tool' | 'user' | 'ipython'`.
- `StreamParser.push(delta): ParsedEvent[]` and `end(): ParsedEvent[]`, where `ParsedEvent` is `content`, `reasoning`, `tool-call-start` (index, name), `tool-call-delta` (index, arguments text) or `tool-call-end`.
- `src/handlers/holdback.ts`: a helper that buffers text that is a prefix of any opener string and releases it when it can no longer become one.
- `src/handlers/reasoning.ts`: a configurable splitter for paired markers, including an unclosed block at a length stop and a stray closing marker at the start (seen in Qwen3 outputs).
- `src/handlers/registry.ts`: `registerHandler`, `getHandler`.

**Out of scope** (name the todo that covers it):

- Concrete handlers (B4–B7).

## Target files

| File | Change |
|---|---|
| `src/handlers/types.ts` | (new) |
| `src/handlers/holdback.ts` | (new) |
| `src/handlers/reasoning.ts` | (new) |
| `src/handlers/registry.ts` | (new) |
| `test/handlers/*.test.ts` | (new) |

## Steps

- [ ] Write the contract types with TSDoc.
- [ ] Write `holdback` with a property-style test that feeds every split of a fixed string and checks the joined output.
- [ ] Generalise buildanagent's `reasoning.ts` to configurable markers.
- [ ] Write the registry; registering a duplicate id throws unless `{ replace: true }`.

## Real-model tests (plan D14)

Test the holdback and the reasoning splitter on recorded real outputs as well as on synthetic split strings. Once C1 has recorded Qwen3 0.6B outputs, add a test that feeds each recorded output at delta sizes 1, 3 and 17 and checks the joined events equal the unsplit parse. Until C1 exists, use the raw outputs in buildanagent's `docs/research/book/tool-calling-spike-run/*.jsonl` (real Qwen3, SmolLM3, Qwen3.5 and MiniCPM5 outputs from WebLLM), copied with attribution.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `Hello <tool` then `_call>{...}` | no `<tool` reaches content |
| `Hello <to` then `day>` | `Hello <today>` released as content |
| Reply that ends mid-opener | `end()` releases the held text as content |
| `</think>` at the very start with no opener | treated as an empty reasoning block, not content |
| Unclosed `<think>` at a length stop | all of it is reasoning |

## Acceptance criteria

Every split position of the five edge-case strings gives the same joined events as feeding the string whole.

## Tests

Vitest, at least 20 cases; one exhaustive split test per edge case.

## Verification

```sh
make check
make test
```

## Docs to update

None beyond TSDoc.

## Risks and open questions

The contract may grow when B6 or B7 meet a format it cannot express; change it there and say why.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
