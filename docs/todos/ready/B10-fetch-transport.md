# B10: Serve /chat/completions in-process with real streaming

| Field | Value |
|---|---|
| ID | `B10` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D8 |
| Depends on | B8, B9 |
| ADRs | None |
| Branch | `feat/b10-fetch` |
| PR title | `feat(fetch): add createFetch with streaming tool calls` |
| Size | M |
| PR | — |

## Goal

`createFetch({ engine, model, baseURL })` returns a `fetch` function that answers `POST <baseURL>/chat/completions` from the bridge, so the `openai` package, `@ai-sdk/openai`'s chat model, `@langchain/openai` and `@openai/agents`' chat-completions model work unchanged. Unlike buildanagent's shim, it streams: text goes out as soon as the parser releases it, and tool-call arguments stream as they arrive.

## Context

- buildanagent's `fetch-shim.ts` (copy under MIT) and its finding that `@ai-sdk/openai`'s default model calls `/responses`, so callers must use `.chat(id)` (buildanagent `docs/todos/done/T81d-playground-local-model-for-more-sdks.md`).
- openai-node 7.71.0 accepts a custom `fetch` ([notes/api-surfaces.md](../../research/open-model-tool-calling/notes/api-surfaces.md)).

## Scope

**In scope:**

- `src/fetch.ts`: SSE framing (`data: <json>\n\n`, final `data: [DONE]`), the usage chunk when `stream_options.include_usage` is set, a non-streaming JSON response when `stream` is false, OpenAI-style error bodies (`{error:{message,type,code}}`) with 400 for bad requests and engine errors, and abort through the request's `signal`.
- Any other path or method answers 404 with an error body.
- Diagnostics (raw text, handler, parse problems) on a response header or an `x_bridge` field only when `debug: true`.

**Out of scope** (name the todo that covers it):

- The AI SDK provider (B11).

## Target files

| File | Change |
|---|---|
| `src/fetch.ts` | (new) |
| `test/fetch.test.ts` | (new) |
| `test/compat/*.test.ts` | (new) end-to-end with `openai`, `@ai-sdk/openai` and `@langchain/openai` against the fake engine |

## Steps

- [ ] Port the shim; replace whole-reply parsing with B8's streaming translate.
- [ ] Write SSE framing and the non-streaming path.
- [ ] Write abort handling.
- [ ] Add compatibility tests with the three client libraries as dev dependencies.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Client aborts mid-stream | engine aborted; stream closes; no unhandled rejection |
| `stream: false` | one `chat.completion` object |
| Two parallel calls streamed | the `openai` stream helper accumulates both with correct ids |
| GET request | 404 |
| Engine throws `grammar-init` | 400 with `type: "local_engine_error"` and the kind in `code` |

## Acceptance criteria

The three compatibility suites pass with streaming text, a single call, parallel calls and a no-tool answer.

## Tests

Vitest, at least 25 cases plus the compatibility suites.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

An SDK may send fields the bridge ignores (`logprobs`, `n`); reject `n > 1` with a 400 and ignore the rest, listing them in the README.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
