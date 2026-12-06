# B4: Port the JSON-envelope strategy as a family-neutral handler

| Field | Value |
|---|---|
| ID | `B4` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D5, D12 |
| Depends on | B2, B3, C1 |
| ADRs | None |
| Branch | `feat/b4-envelope` |
| PR title | `feat(handlers): add the JSON envelope strategy` |
| Size | M |
| PR | — |

## Goal

The envelope strategy writes the tools into the system prompt, constrains the reply to a JSON object that is either one tool call or an answer, and maps it back to OpenAI `tool_calls`. It is the only strategy with a passing record (Qwen3 1.7B: 94 of 95; 4B: 81 of 95). This todo ports it with the Qwen-specific parts made configurable, and adds an incremental reader so the answer text can stream before the JSON closes.

## Context

- buildanagent's `apps/manual/src/playground/local-model/manual-bridge.ts` and `messages.ts` (copy under MIT).
- [Report, measurements](../../research/open-model-tool-calling/README.md#only-a-generic-json-envelope-on-qwen3-has-passed-so-far).
- WebLLM 0.2.89 takes the `json_object` schema as a string ([notes/webllm.md](../../research/open-model-tool-calling/notes/webllm.md)).
- Plan D8: the answer sits inside a JSON string, so streaming it needs a reader that decodes that string as it arrives.

## Scope

**In scope:**

- `src/handlers/envelope.ts`: a handler factory `envelope({ resultWrapper, thinking })` whose default result wrapper is neutral text (`Tool result for <name> (<id>):`), with a `qwen` preset that keeps `<tool_response>`.
- The `anyOf` schema with one branch per tool (its own parameter schema) plus `answer`, and an `output` branch when the request asks for `response_format` with tools.
- History rewrite: past tool calls become envelopes, results become user turns through the wrapper.
- An incremental parser: once the stream shows `{"type":"answer","text":"`, it emits decoded `content` deltas (handling `\\uXXXX` and escapes split across deltas) until the closing quote.
- Tolerant parsing under plan D12: a bare `{"name","arguments"}` object counts as a call only when tools were offered, the name matches a tool, the object is the whole reply and no `response_format` was requested.

**Out of scope** (name the todo that covers it):

- Parallel calls: the envelope has one call per turn; B8a sets the `parallel` capability to false for it.

## Target files

| File | Change |
|---|---|
| `src/handlers/envelope.ts` | (new) |
| `src/handlers/json-string-reader.ts` | (new) incremental JSON string decoder |
| `test/handlers/envelope.test.ts` | (new) |
| `test/fixtures/outputs/envelope/*.json` | (new) recorded outputs copied from buildanagent's runs |

## Steps

- [ ] Copy the manual bridge and its helpers; remove the playground's fetch and frame code.
- [ ] Make the result wrapper and the thinking switch options.
- [ ] Write the incremental string reader with an every-split test.
- [ ] Port the bridge's tests; add tests on recorded outputs.
- [ ] Register it as handler id `envelope`.

## Real-model tests (plan D14)

Add cases to `test/real/` that send this handler's rendered prompt to Qwen3 0.6B and SmolLM2 360M on the CPU tier (C1), with greedy decoding, for: no tools; one call; a result followed by a final answer. Skip the parallel case, because the envelope allows one call per turn. Assert on parsed structure: the call's name, that its arguments pass the tool's schema, and that no tag leaks into content. Record every output as a fixture. Add the same cases to C2's WebLLM suite once C2 exists.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Output `{"type":"answer","text":"Hi"}` fed one character at a time | content deltas join to `Hi`; no JSON leaks |
| Escape `\\n` split between two deltas | decoded as one newline |
| Output cut at the length limit mid-JSON | `unparseable` diagnostic with the raw text |
| Bare `{"name":"get_weather","arguments":{}}` with that tool offered | one tool call |
| Same object when the caller set `response_format` | content, not a call |
| Same object with no tool named `get_weather` | content, not a call |
| Request with `response_format` and tools | answer branch carries `output` |

## Acceptance criteria

The ported tests pass; every recorded envelope output from buildanagent's Qwen3 runs parses to the call or answer the original bridge produced; every split of the edge-case strings gives the same events.

## Tests

Vitest, at least 30 cases including all recorded Qwen3 outputs.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

The neutral wrapper changes the prompt that passed on Qwen3; the Qwen3 registry entry uses the `qwen` preset until M3b measures the neutral one.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
