# B1: Define the core types, the engine interface and a fake engine

| Field | Value |
|---|---|
| ID | `B1` |
| Status | `done` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D7, D8 |
| Depends on | S1 |
| ADRs | None |
| Branch | `feat/b1-core-types` |
| PR title | `feat(core): add wire types, the engine interface and a fake engine` |
| Size | M |
| PR | — |

## Goal

This todo adds the pieces that every later todo builds on: the OpenAI Chat Completions wire types the bridge accepts and emits, the `Engine` interface with its message and input types, `BridgeError`, and a `FakeEngine` that replays recorded outputs so all tests run offline.

## Context

- Plan D7 fixes the interface's shape: streaming text with abort, usage, declared constraint kinds and a raw-prompt flag.
- buildanagent's `apps/manual/src/playground/local-model/types.ts` has the wire types; copy them under the MIT licence and say so in the commit.
- The research's API-surface notes give the chunk shape from openai-node 7.71.0 ([notes/api-surfaces.md](../../research/open-model-tool-calling/notes/api-surfaces.md)).

## Scope

**In scope:**

- `src/wire.ts`: request (`messages`, `tools`, `tool_choice` incl. named and `allowed_tools`, `parallel_tool_calls`, `response_format`, `max_tokens`/`max_completion_tokens`, `temperature`, `stop`, `stream`, `stream_options.include_usage`), response, chunk and error-body types.
- `src/engine.ts`: `interface Engine { readonly id: string; readonly capabilities: { constraints: readonly ConstraintKind[]; rawPrompt: boolean; contextWindow: number }; generate(input: EngineInput, signal?: AbortSignal): AsyncIterable<EngineEvent>; }` where `EngineInput` is chat messages or a raw prompt plus an optional constraint, and `EngineEvent` is `text` deltas then one `done` with finish reason and usage.
- `src/errors.ts`: one `BridgeError` class with a `kind` (`no-webgpu`, `model-load`, `grammar-init`, `context-overflow`, `aborted`, `engine`, `unparseable`).
- `src/testing/fake-engine.ts`, exported as `webllm-bridge/testing`: replays a scripted list of outputs, split into deltas of a configurable size, and records every input it received.

**Out of scope** (name the todo that covers it):

- Handlers (B2) and the WebLLM adapter (B9).

## Target files

| File | Change |
|---|---|
| `src/wire.ts` | (new) OpenAI wire types |
| `src/engine.ts` | (new) the Engine interface |
| `src/errors.ts` | (new) BridgeError |
| `src/testing/fake-engine.ts` | (new) FakeEngine |
| `package.json` | add the `./testing` export |
| `test/fake-engine.test.ts` | (new) |

## Steps

- [x] Copy and trim the wire types from buildanagent; add `allowed_tools` and the named `tool_choice` form.
- [x] Write `Engine`, `EngineInput`, `EngineEvent`, `ConstraintKind` with TSDoc.
- [x] Write `BridgeError` with its kinds.
- [x] Write `FakeEngine`; it honours `signal` by stopping and throwing `BridgeError('aborted')`.
- [x] Export everything from `src/index.ts` and `src/testing/index.ts`.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| FakeEngine with delta size 1 | emits one character per `text` event |
| Abort mid-stream | iteration stops and throws a `BridgeError` of kind `aborted` |
| Script exhausted | throws a `BridgeError` of kind `engine` that names the call number |
| Scripted `length` finish | the `done` event carries `finishReason: "length"` |

## Acceptance criteria

All exported types have TSDoc. The fake engine passes its tests and later todos can import it from `webllm-bridge/testing`.

## Tests

Vitest: at least 8 cases for FakeEngine, covering the edge cases above.

## Verification

```sh
make check
make test
```

## Docs to update

`docs/agents/layout.md` for `src/testing/`.

## Risks and open questions

The engine interface may need a change once B9 meets WebLLM; that is expected, and B9 updates it.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record (2026-12-06)

**Outcome:** the core types, the `Engine` interface, `BridgeError` and `FakeEngine` are in place, and later todos import the fake engine from `webllm-bridge/testing`.

**What was built:**
- `src/wire.ts`: the Chat Completions request, response, chunk and error-body types. The message, tool and `response_format` types come from buildanagent's `apps/manual/src/playground/local-model/types.ts` under MIT. `tool_choice` (including the named and `allowed_tools` forms), `parallel_tool_calls`, `stop` and the response, chunk and error shapes are new, and were checked against openai-node 7.71.0's declarations.
- `src/engine.ts`: `Engine`, `EngineInput` (chat messages or a raw prompt, with generation options and an optional constraint), `EngineEvent` (text events, then one `done` event with the finish reason and usage), `EngineFinishReason`, `EngineCapabilities` and `ConstraintKind`. The `Engine` docs say that ending the iteration early stops the generation and frees the engine.
- `src/errors.ts`: `BridgeError` with the seven kinds.
- `src/testing/`: `FakeEngine`, exported as `webllm-bridge/testing` through a new `./testing` entry in `package.json`.
- `test/fake-engine.test.ts`: 18 tests, 17 for `FakeEngine` and one for `BridgeError`.

**Changes from the Scope sketch, and additions:**
- `EngineInput` carries `maxTokens`, `temperature` and `stop` as well as the constraint, because the bridge must pass the caller's limits to the engine.
- A constraint is `{ kind, source }`, where `source` is the text form the engine takes for that kind.
- `allowed_tools` entries are typed as open objects, as openai-node types them, not as named functions.
- The fake engine counts code points when it splits text, so no delta splits a surrogate pair. Its default usage is 0 prompt tokens and one completion token per delta.
- `generate` records the input and takes its scripted output at call time, not when iteration starts, so two streams opened together get their outputs in call order.
- The `runs` getter reports how each call ended: `pending`, `done`, `aborted`, `stopped-early` or `failed`.
- Inputs the capabilities exclude are rejected, as a real engine would reject them: a raw prompt without `rawPrompt` throws a `BridgeError` of kind `engine`, and an unsupported constraint kind throws one of kind `grammar-init`.

**Checked locally:** `make check` and `make test` pass. A build serves both `webllm-bridge` and `webllm-bridge/testing` through the package's exports, and `FakeEngine` replays through the built files.

**Still open:** B9 may change the engine interface once it meets WebLLM, as the todo expected.

