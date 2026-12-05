# B8: Plan each request: tool choice, parallel calls, ids, results and context

| Field | Value |
|---|---|
| ID | `B8` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D6 |
| Depends on | B4, B5 |
| ADRs | None |
| Branch | `feat/b8-request-planner` |
| PR title | `feat(core): add the request planner` |
| Size | M |
| PR | — |

## Goal

The request planner turns one OpenAI request into one engine call and turns the handler's parsed events back into OpenAI deltas. It owns everything no template expresses: `tool_choice`, `parallel_tool_calls`, call ids, mapping results back to calls, and refusing a prompt that will not fit the context window.

## Context

- Plan D6.
- No template carries tool-call ids ([notes/tool-call-formats.md](../../research/open-model-tool-calling/notes/tool-call-formats.md)).
- SmolLM3 overflowed a 4,096-token context in buildanagent's runs.

## Scope

**In scope:**

- `src/planner.ts`: `plan(request, model): EnginePlan` and `translate(events): ChatCompletionChunk[]`.
- `tool_choice`: `none` drops tools from the prompt; `auto` uses the handler's lazy constraint; `required` and a named tool use the hard one; `allowed_tools` filters the list.
- `parallel_tool_calls: false`, or a handler without parallel support, constrains to one call.
- Ids `call_<n>` unique within the conversation; results matched by id and placed by `resultTurn`.
- A context check with the engine's tokenizer if it has one, else a character estimate with a stated margin, failing with `BridgeError('context-overflow')`.

**Out of scope** (name the todo that covers it):

- Streaming over HTTP (B10).

## Target files

| File | Change |
|---|---|
| `src/planner.ts` | (new) |
| `test/planner.test.ts` | (new) |

## Steps

- [ ] Write `plan()` for each tool choice.
- [ ] Write `translate()` producing the openai-node chunk shape: first piece carries `id` and `function.name`, later pieces carry `function.arguments` fragments, then `finish_reason: "tool_calls"`.
- [ ] Write id minting and result mapping.
- [ ] Write the context check.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `tool_choice: {type:'function', function:{name:'x'}}` with tool x missing | 400-style `BridgeError` naming x |
| Result for an unknown id | error naming the id |
| Two results for one call | error |
| `parallel_tool_calls: false` and the model emits two calls | constraint prevents it; if the engine ignores the constraint, only the first call is returned and a diagnostic is attached |
| Prompt 10 tokens over the window | `context-overflow` before generation |

## Acceptance criteria

For each handler, a request through `plan()` and the fake engine gives chunks that the `openai` package's stream helper accumulates into the expected message (test with `openai` as a dev dependency).

## Tests

Vitest, at least 30 cases.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

The character estimate is rough; the WebLLM adapter's `tokenize()` should replace it wherever it is available.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
