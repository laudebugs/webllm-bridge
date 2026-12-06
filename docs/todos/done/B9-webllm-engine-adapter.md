# B9: Wrap WebLLM as an engine

| Field | Value |
|---|---|
| ID | `B9` |
| Status | `done` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D2, D7 |
| Depends on | B1 |
| ADRs | None |
| Branch | `feat/b9-webllm-engine` |
| PR title | `feat(webllm): add the WebLLM engine adapter` |
| Size | M |
| PR | [#13](https://github.com/laudebugs/webllm-bridge/pull/13) |

## Goal

`webllmEngine(mlcEngine)` adapts a WebLLM `MLCEngine`, `WebWorkerMLCEngine` or `ServiceWorkerMLCEngine` to the bridge's `Engine` interface. It never passes `tools`, sends the constraint as `response_format`, streams text, aborts with `interruptGenerate()`, reports usage and grammar timings, and maps WebLLM's errors to `BridgeError` kinds.

## Context

- Plan D2 and D7. WebLLM 0.2.89's `response_format` types: `json_object` (schema as a string), `grammar`, `structural_tag` ([notes/webllm.md](../../research/open-model-tool-calling/notes/webllm.md)).
- buildanagent's `engine-service.ts`, `engine-worker.ts`, `protocol.ts` and `failures.ts` (copy under MIT).
- `enable_thinking: false` writes an empty `<think>` block into the reply prefix whatever the template (buildanagent fact-check row T81f-9).

## Scope

**In scope:**

- `src/webllm/engine.ts` with the adapter; `@mlc-ai/web-llm` as a peer dependency `>=0.2.89 <0.3.0` and a dev dependency pinned to 0.2.89 for types.
- The adapter accepts an already-created engine, so callers choose main thread, worker or service worker.
- Chat path per plan D3; a raw-prompt path behind `capabilities.rawPrompt` only if S2 recommends it.
- Error mapping: `GrammarMatcherInitError` → `grammar-init`; WebGPU missing → `no-webgpu`; load errors → `model-load`; abort → `aborted`.
- `usage.extra` grammar timings exposed on the `done` event.

**Out of scope** (name the todo that covers it):

- Model download UI, caching policy and storage persistence (left to the caller; R1's README shows `navigator.storage.persist()`).

## Target files

| File | Change |
|---|---|
| `src/webllm/engine.ts` | (new) |
| `src/webllm/errors.ts` | (new) error mapping |
| `test/webllm/engine.test.ts` | (new) against a stub of the MLCEngine API |
| `package.json` | peer and dev dependency |

## Steps

- [x] Write a typed stub of the parts of `MLCEngine` the adapter uses, from 0.2.89's `.d.ts`.
- [x] Write the adapter and the error mapping.
- [x] Test streaming, abort, usage and each error against the stub.
- [ ] (pending, owner) Owner check: run one generation per constraint kind on a real model in Chrome and record the result in the PR; C2 turns this check into the nightly WebLLM suite.

## Real-model tests (plan D14)

The adapter's real-model tests are C2's suite; this todo's stub tests check the mapping only. The owner check in Steps runs one generation per constraint kind on a real model and its output is recorded as a fixture.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Abort during prefill | `interruptGenerate()` called; iterator throws `aborted` |
| `GrammarMatcherInitError` thrown | `BridgeError` kind `grammar-init` with the original message |
| A second `generate` while one runs | waits its turn (one generation per engine) |
| Model whose `enable_thinking:false` produces `<think></think>` | adapter passes it through; the handler's reasoning splitter removes it |

## Acceptance criteria

Stub tests pass; the owner's real-browser check is recorded in the PR as passed or pending.

## Tests

Vitest with the stub, at least 15 cases.

## Verification

```sh
make check
make test
```

## Docs to update

`docs/agents/layout.md` for `src/webllm/`.

## Risks and open questions

The real-browser check needs the owner's machine; mark it pending if it cannot run.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record (2026-12-06)

**Outcome:** `webllmEngine()` runs the bridge's `Engine` interface on an already-loaded WebLLM 0.2.89 engine, on the main thread or in a worker. It never sends `tools`. The stub tests pass; the real-browser check is pending.

**What was built:**
- `src/webllm/engine.ts`: `webllmEngine(engine, { modelId, contextWindow, enableThinking? })` and the `WebLLMChatEngine` type, the four members of `MLCEngineInterface` it uses. It streams through `chat.completions.create` with `include_usage`, sends the constraint as `response_format` (`json_schema` as `json_object` with `schema`, `grammar`, `structural_tag`; no regex), and resets the chat before each request. It runs one generation at a time. A generation joins the queue when its iteration starts, so a result that is never iterated holds nothing up.
- Abort calls `interruptGenerate()` and is checked before every read of WebLLM's stream. WebLLM starts generating on the first read and clears its interrupt flag then, so an abort that came earlier stops the generation before WebLLM generates anything. Ending early closes WebLLM's stream with `return()`, which stops the model and releases WebLLM's model lock in `asyncGenerate`'s `finally`. A worker engine forwards the close as `completionStreamReturn`.
- `src/webllm/errors.ts`: `fromWebLLMError` maps 14 WebLLM error classes to `BridgeError` kinds. It matches the class name, or, for a worker engine that sends `String(error)` across `postMessage`, the name prefix of the message. It is exported, because WebGPU and model-load errors come from `CreateMLCEngine` and `reload`, before an adapter exists.
- `src/engine.ts`: the done event gains optional `timings` (`EngineTimings`) from WebLLM's `usage.extra`, grammar timings included.
- `@mlc-ai/web-llm` is an optional peer dependency, `>=0.2.89 <0.3.0`, and a dev dependency pinned to 0.2.89. It is Apache-2.0, as is `@mlc-ai/web-runtime`. `src/` imports no WebLLM code at run time.
- 36 tests in `test/webllm/engine.test.ts`, against a stub that behaves like WebLLM 0.2.89 on starting a generation, interrupting and closing early. The type check also proves that `MLCEngineInterface` fits `WebLLMChatEngine`.

**Changes from the Scope sketch:**
- The Goal's `webllmEngine(mlcEngine)` takes a second argument, `{ modelId, contextWindow }`, because WebLLM's engine keeps both private (`loadedModelIdToChatConfig`). B12's registry can supply them.
- `enableThinking` is an adapter option, since the core's `GenerationOptions` has no thinking switch. When unset, nothing is sent.
- The done event carries all of WebLLM's timings, not only the grammar ones. WebLLM 0.2.89 reports grammar timings only for `grammar` and `json_object`, not for `structural_tag`. A NaN per-token grammar time, which WebLLM reports for a reply with no tokens, is left out.

**Behaviour the sketch left open:**
- The chat is reset before every request, as buildanagent does. WebLLM would reset on its own when a conversation does not continue the last one, so this is not needed for correctness. It keeps `prompt_tokens` as the whole prompt and every request on the same starting state. Reusing the KV cache across turns is left for M2's per-turn timings to justify (plan §6).
- A regex constraint, and a raw prompt, fail before WebLLM is called: `grammar-init` and `engine`, as `FakeEngine` reports an unsupported constraint or input.
- `ContextWindowSizeExceededError` maps to `context-overflow`, and the `InvalidResponseFormat*` errors map to `grammar-init`. `DeviceLostError` maps to `model-load`, because WebLLM 0.2.89 throws it only at the end of `reload`.
- An abort that WebLLM reports as finish reason `abort` without the adapter's signal fails as `engine`, because someone else interrupted the engine. The adapter assumes it is the engine's only user.
- A worker's error keeps its `Name: ` prefix in the bridge message, because that is the text WebLLM sent.

**Checked locally:** removing the queue wait fails two tests. Removing the stream's `return()` fails three. Removing the catch on the interrupt promise fails the run with unhandled rejections. Removing the abort check before reads lets an early abort send text, which one test catches. **Reviews:** `/code-review high` had 2 standards findings, 7 bug or wrong-claim findings and 6 judgement calls on the standards axis, plus 5 deviations and 3 scope notes on the spec axis. The readability review had 7 findings and 2 nits. Each is fixed or explained in the commit that answers it.

**Still open:** the owner check. Run one generation per constraint kind (`structural_tag`, `grammar`, `json_schema`) on a real model in Chrome and record it in the PR. C2 turns it into the nightly WebLLM suite. A raw-prompt path waits on S2.
