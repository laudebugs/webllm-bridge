# B9: Wrap WebLLM as an engine

| Field | Value |
|---|---|
| ID | `B9` |
| Status | `ongoing` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D2, D7 |
| Depends on | B1 |
| ADRs | None |
| Branch | `feat/b9-webllm-engine` |
| PR title | `feat(webllm): add the WebLLM engine adapter` |
| Size | M |
| PR | — |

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

- [ ] Write a typed stub of the parts of `MLCEngine` the adapter uses, from 0.2.89's `.d.ts`.
- [ ] Write the adapter and the error mapping.
- [ ] Test streaming, abort, usage and each error against the stub.
- [ ] Owner check: run one generation per constraint kind on a real model in Chrome and record the result in the PR; C2 turns this check into the nightly WebLLM suite.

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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
