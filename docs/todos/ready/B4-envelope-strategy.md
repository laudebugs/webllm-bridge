# B4: Port the JSON-envelope strategy as a family-neutral handler

| Field | Value |
|---|---|
| ID | `B4` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D5 |
| Depends on | B2, B3 |
| ADRs | None |
| Branch | `feat/b4-envelope` |
| PR title | `feat(handlers): add the JSON envelope strategy` |
| Size | M |
| PR | — |

## Goal

The envelope strategy writes the tools into the system prompt, constrains the reply to a JSON object that is either one tool call or an answer, and maps it back to OpenAI `tool_calls`. It is the only strategy with a passing record (Qwen3 1.7B: 94 of 95; 4B: 81 of 95). This todo ports it with the Qwen-specific parts made configurable.

## Context

- buildanagent's `apps/manual/src/playground/local-model/manual-bridge.ts` and `messages.ts` (copy under MIT).
- [Report, measurements](../../research/open-model-tool-calling/README.md#only-a-generic-json-envelope-on-qwen3-has-passed-so-far).
- WebLLM 0.2.89 takes the `json_object` schema as a string ([notes/webllm.md](../../research/open-model-tool-calling/notes/webllm.md)).

## Scope

**In scope:**

- `src/handlers/envelope.ts`: a handler factory `envelope({ resultWrapper, thinking })` whose default result wrapper is neutral text (`Tool result for <name> (<id>):`), with a `qwen` preset that keeps `<tool_response>`.
- The `anyOf` schema with one branch per tool (its own parameter schema) plus `answer`, and an `output` branch when the request asks for `response_format` with tools.
- History rewrite: past tool calls become envelopes, results become user turns through the wrapper.
- A parser that accepts a bare `{"name","arguments"}` object as a call, since such outputs appeared in the recorded runs.

**Out of scope** (name the todo that covers it):

- Parallel calls: the envelope has one call per turn; B8 sets `parallel` capability to false for it.

## Target files

| File | Change |
|---|---|
| `src/handlers/envelope.ts` | (new) |
| `test/handlers/envelope.test.ts` | (new) |
| `test/fixtures/outputs/envelope/*.json` | (new) recorded outputs copied from buildanagent's runs |

## Steps

- [ ] Copy the manual bridge and its helpers; remove the playground's fetch and frame code.
- [ ] Make the result wrapper and the thinking switch options.
- [ ] Port its tests; add tests on recorded outputs.
- [ ] Register it as handler id `envelope`.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Output `{"type":"answer","text":"Hi"}` | content `Hi`, no tool calls |
| Output cut at the length limit mid-JSON | `unparseable` diagnostic with the raw text |
| Bare `{"name":"get_weather","arguments":{}}` | one tool call |
| Unknown tool name inside a valid envelope | `unparseable` with reason `unknown-tool` |
| Request with `response_format` and tools | answer branch carries `output` |

## Acceptance criteria

The ported tests pass, and every recorded envelope output from buildanagent's Qwen3 runs parses to the same call or answer the original bridge produced.

## Tests

Vitest, at least 25 cases including all recorded Qwen3 outputs.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

The neutral wrapper changes the prompt that passed on Qwen3; the Qwen3 registry entry must use the `qwen` preset until M3 measures the neutral one.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
