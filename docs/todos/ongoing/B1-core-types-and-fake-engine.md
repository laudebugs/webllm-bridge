# B1: Define the core types, the engine interface and a fake engine

| Field | Value |
|---|---|
| ID | `B1` |
| Status | `ongoing` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D7, D8 |
| Depends on | S1 |
| ADRs | None |
| Branch | `feat/b1-core-types` |
| PR title | `feat(core): add wire types, the engine interface and a fake engine` |
| Size | M |
| PR | — |

## Goal

This todo adds four things that every later todo builds on: the OpenAI Chat Completions wire types the bridge accepts and emits, the internal message model, the `Engine` interface, and a `FakeEngine` that replays recorded outputs so all tests run offline.

## Context

- Plan D7 fixes the interface's shape: streaming text with abort, usage, declared constraint kinds and a raw-prompt flag.
- buildanagent's `apps/manual/src/playground/local-model/types.ts` has the wire types; copy them under the MIT option and say so in the commit.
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

- [ ] Copy and trim the wire types from buildanagent; add `allowed_tools` and the named `tool_choice` form.
- [ ] Write `Engine`, `EngineInput`, `EngineEvent`, `ConstraintKind` with TSDoc.
- [ ] Write `BridgeError` with its kinds.
- [ ] Write `FakeEngine`; it honours `signal` by stopping and throwing `BridgeError('aborted')`.
- [ ] Export everything from `src/index.ts` and `src/testing/index.ts`.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| FakeEngine with delta size 1 | emits one character per `text` event |
| Abort mid-stream | iteration stops and throws a `BridgeError` of kind `aborted` |
| Script exhausted | throws a clear error naming the call number |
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

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
