# B2: Define the handler contract and the streaming parser utilities

| Field | Value |
|---|---|
| ID | `B2` |
| Status | `done` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D4 |
| Depends on | B1 |
| ADRs | None |
| Branch | `feat/b2-handler-contract` |
| PR title | `feat(core): add the format handler contract and streaming parser` |
| Size | M |
| PR | #9 |

## Goal

A format handler is a small object with `render`, `createParser`, `constraint`, `reasoning` and `resultTurn` parts (plan D4; this todo first named the fourth part `thinking`). This todo defines that contract and the shared streaming machinery every handler uses: holding back a partial opener such as `<tool_call` so it never leaks into `content`, and splitting reasoning off before tool parsing.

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

- [x] Write the contract types with TSDoc.
- [x] Write `holdback` with a property-style test that feeds every split of a fixed string and checks the joined output.
- [x] Generalise buildanagent's `reasoning.ts` to configurable markers.
- [x] Write the registry; registering a duplicate id throws unless `{ replace: true }`.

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

`docs/agents/layout.md` (new rows for `src/handlers/` and `test/fixtures/`) and the plan's B2 link.

## Risks and open questions

The contract may grow when B6 or B7 meet a format it cannot express; change it there and say why.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record (2026-12-06)

**Outcome:** the format handler contract, its registry and two streaming helpers are in place. They give the same events however a reply is split, on the synthetic edge cases and on 198 real model outputs.

**What was built:**
- `src/handlers/types.ts`: `FormatHandler`, `RenderInput`, `ReasoningSpec`, `ReasoningMarkers`, `ResultTurn`, `StreamParser` and `ParsedEvent`.
- `src/handlers/holdback.ts`: `MarkerHoldback`, which releases text that cannot become a marker and holds back a tail that can, with its helpers `partialMarkerLength` and `findFirstMarker`. `assertStreamableMarkers` rejects a marker set in which one marker occurs inside another, such as `<tool` beside `<tool_call>`, because a split reply could find either; with that rule, the earliest marker is the one found, however the reply is split.
- `src/handlers/reasoning.ts`: `ReasoningSplitter`, which takes a leading reasoning block off the reply with any pair of markers. It trims the whitespace around the block and at the start of the content after it. Its `endsAt` option lists markers, such as the format's tool-call opener, that also end the block, so a call a model starts without closing its reasoning still reaches the parser.
- `src/handlers/registry.ts`: `createHandlerRegistry`, and `registerHandler` and `getHandler` on a default registry.
- `test/fixtures/webllm-spike-outputs.json`: 198 raw outputs from eleven model builds in buildanagent's in-browser spike, ten under WebLLM and one under Transformers.js, written by `scripts/extract-webllm-outputs.mjs`. Every output with a `<tool_call>` opener or a closing `</think>` with no opening one is kept, plus up to 12 others per model. Each entry names its model, revision, engine and date (plan D14).
- 56 tests in `test/handlers/`.

**Changes from the Scope sketch:**
- `render` returns `readonly EngineMessage[] | string`, and `constraint` returns B1's `EngineConstraint`.
- The handler's `thinking` part is `reasoning: ReasoningSpec`, so the contract says "reasoning" throughout. It holds the markers and a `canDisable` flag. `render` applies the switch itself, through `RenderInput.enableReasoning`, because each family switches reasoning off its own way.
- `ResultTurn` keeps `ipython`, but an engine's chat messages have no such role, so a handler that needs one renders a raw prompt.

**Behaviour the sketch left open:**
- `ReasoningSplitter` takes a `startsInside` option for templates that open the reasoning block in the prompt, so the reply starts inside it. An opening marker the model repeats there is dropped. `ReasoningSpec.startsInside` tells a handler's parser to set it.
- A `ReasoningSplitter` reads one reply and throws if used after `end`; a parser is made per reply.
- A reply that ends inside the reasoning block is all reasoning, whatever the finish reason. `StreamParser.end` takes no finish reason, because the reasoning it would reclassify has already streamed; `endsAt` catches a call inside the block instead.
- Only a leading reasoning block counts. A `<think>` block later in the reply stays content, as in buildanagent's `reasoning.ts`. SmolLM3 sometimes writes `</think>` after an answer; that stays content too.
- A duplicate id throws a plain `Error`, since registering twice is a programming mistake, not a failed request.
- Each edge case has one test that tries every two-piece split, and every three-piece split for strings of 40 characters or fewer.

**Checked locally:** turning the holdback off fails 10 tests, and removing the reasoning splitter's whitespace holdback fails 5, so the tests catch both bugs. **Reviews:** high 9 findings, readability 10 and 6 nits, medium 6, all fixed or explained in their commits; low found none. The recorded-output tests also check what the whole reply parses to: every `<tool_call>` is found, and each closed leading block's trimmed text is the reasoning.

**Still open:** C1's recorded Qwen3 0.6B outputs replace or join the spike fixture once C1 lands. B6 or B7 may grow the contract.
