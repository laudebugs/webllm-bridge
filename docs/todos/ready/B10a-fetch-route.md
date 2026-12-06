# B10a: Serve /chat/completions in-process

| Field | Value |
|---|---|
| ID | `B10a` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D8, D13 |
| Depends on | B8b, B9 |
| ADRs | None |
| Branch | `feat/b10a-fetch-route` |
| PR title | `feat(fetch): add createFetch with SSE framing and a request queue` |
| Size | M |
| PR | — |

## Goal

`createFetch({ engine, model, baseURL })` returns a `fetch` function that answers `POST <baseURL>/chat/completions` from the bridge. With it, the `openai` package, `@ai-sdk/openai`'s chat model, `@langchain/openai` and `@openai/agents`' chat-completions model work unchanged. This todo builds the route, the SSE framing, the error bodies and the request queue; B10b adds incremental streaming.

## Context

- buildanagent's `fetch-shim.ts` (copy under MIT) and its finding that `@ai-sdk/openai`'s default model calls `/responses`, so callers use `.chat(id)` (buildanagent `docs/todos/done/T81d-playground-local-model-for-more-sdks.md`).
- openai-node 7.71.0 accepts a custom `fetch` ([notes/api-surfaces.md](../../research/open-model-tool-calling/notes/api-surfaces.md)).
- Plan D13: WebLLM runs one generation at a time per model.

## Scope

**In scope:**

- `src/fetch.ts`: SSE framing (`data: <json>\n\n`, final `data: [DONE]`), the usage chunk when `stream_options.include_usage` is set, a non-streaming JSON response when `stream` is false, OpenAI-style error bodies (`{error:{message,type,code}}`) with 400 for bad requests and engine errors, and abort through the request's `signal`.
- A FIFO queue: concurrent requests wait their turn; aborting a queued request removes it without touching the running one.
- Any other path or method answers 404 with an error body. `n > 1` answers 400.
- Diagnostics on an `x_bridge` field only when `debug: true`.
- In this todo, the route emits chunks only after the parser has finished the whole reply, as buildanagent's shim does.

**Out of scope** (name the todo that covers it):

- Incremental streaming (B10b).

## Target files

| File | Change |
|---|---|
| `src/fetch.ts` | (new) |
| `src/queue.ts` | (new) |
| `test/fetch.test.ts` | (new) |

## Steps

- [ ] Port the shim onto B8a's `plan`/`translate`.
- [ ] Write the queue and its abort handling.
- [ ] Write SSE framing, the non-streaming path and error bodies.

## Real-model tests (plan D14)

On the CPU tier, point the `openai` client's `fetch` at `createFetch()` over C1's engine and Qwen3 0.6B: a no-tool answer, one call, and two concurrent requests that must queue. C2 repeats the same cases through WebLLM in Chrome.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Two concurrent requests | second starts after the first ends |
| Queued request aborted | removed; the running one is unaffected |
| Running request aborted | engine aborted; stream closes; next queued request starts |
| `stream: false` | one `chat.completion` object |
| GET request | 404 |
| Engine throws `grammar-init` | 400 with `type: "local_engine_error"` and the kind in `code` |

## Acceptance criteria

The `openai` client completes a no-tool answer, a single call and a parallel call through the route against the fake engine.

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

An SDK may send fields the bridge ignores (such as `logprobs` and `seed`); ignore them and list them in the README.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
