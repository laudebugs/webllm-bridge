# B8a: Plan each request: tool choice, parallel calls, ids and results

| Field | Value |
|---|---|
| ID | `B8a` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D6 |
| Depends on | B4, B5b |
| ADRs | None |
| Branch | `feat/b8a-request-planner` |
| PR title | `feat(core): add the request planner` |
| Size | M |
| PR | — |

## Goal

The request planner turns one OpenAI request into one engine call and turns the handler's parsed events back into OpenAI deltas. It owns what no template expresses: `tool_choice`, `parallel_tool_calls`, call ids, mapping results back to calls, and which caller `response_format` combinations each strategy supports.

## Context

- Plan D6.
- No template carries tool-call ids ([notes/tool-call-formats.md](../../research/open-model-tool-calling/notes/tool-call-formats.md)).

## Scope

**In scope:**

- `src/planner.ts`: `plan(request, model): EnginePlan` and `translate(events): ChatCompletionChunk[]`.
- `tool_choice`: `none` drops tools from the prompt; `auto` uses the handler's lazy constraint; `required` and a named tool use the hard one; `allowed_tools` filters the list.
- `parallel_tool_calls: false`, or a handler without parallel support, constrains to one call.
- Mint ids `call_<n>` that are unique within the conversation; match each result to its call by id and place it by `resultTurn`.
- Caller `response_format` with tools: supported on the envelope; on the native strategy, rejected with a 400-style `BridgeError` that names the envelope as the alternative.

**Out of scope** (name the todo that covers it):

- Argument validation and the context check (B8b); HTTP (B10a).

## Target files

| File | Change |
|---|---|
| `src/planner.ts` | (new) |
| `test/planner.test.ts` | (new) |

## Steps

- [ ] Write `plan()` for each tool choice.
- [ ] Write `translate()` producing the openai-node chunk shape, since openai-node's stream helper throws without the role or the type:
  - the first chunk of the choice carries `role: "assistant"`;
  - the first piece of each tool call carries `id`, `type: "function"` and `function.name`;
  - later pieces carry fragments of `function.arguments`;
  - the last chunk carries `finish_reason: "tool_calls"`.
- [ ] Write id minting and result mapping.
- [ ] Write the `response_format` rule.

## Real-model tests (plan D14)

On the CPU tier, run `plan()` and `translate()` end to end against Qwen3 0.6B through C1's engine for: `tool_choice` `auto` with a tool question; `none` (expects an answer and no tools in the prompt); a named tool; `parallel_tool_calls: false` with a question that invites two calls; and a two-turn exchange where the result goes back by id. Assert on structure: call names, ids that match across turns, and arguments that pass the schema. The hard constraints for `required` and named tools need WebLLM, so their real cases go in C2's suite.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Named tool missing from `tools` | 400-style `BridgeError` naming it |
| Result for an unknown id | error naming the id |
| Two results for one call | error |
| `parallel_tool_calls: false` and the engine ignores the constraint | first call returned, diagnostic attached |
| Native strategy with `response_format` | 400-style error naming the envelope |

## Acceptance criteria

For the envelope and hermes-json, a request through `plan()` and the fake engine gives chunks that the `openai` package's stream helper accumulates into the expected message (`openai` as a dev dependency).

## Tests

Vitest, at least 25 cases.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

None.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
