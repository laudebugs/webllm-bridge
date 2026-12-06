# B5a: Render and parse the hermes-json format

| Field | Value |
|---|---|
| ID | `B5a` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D4, D12 |
| Depends on | B2, B3, C1 |
| ADRs | None |
| Branch | `feat/b5a-hermes-json` |
| PR title | `feat(handlers): render and parse the hermes-json format` |
| Size | M |
| PR | — |

## Goal

Most small tool-capable models (Qwen2.5, Qwen3, Hermes, SmolLM3 in XML-tools mode, Granite 4) call tools as `<tool_call>{"name":…,"arguments":{…}}</tool_call>` and take results in `<tool_response>`. This todo writes the prompts for those presets and the streaming parser; B5b adds the constraints.

## Context

- [Report, format families](../../research/open-model-tool-calling/README.md#open-models-use-seven-tool-call-formats-that-need-four-or-five-parsers), family A.
- buildanagent's `apps/manual/spikes/tool-calling/native-bridge.ts` has the Qwen3 and SmolLM3 writers.
- `<tool_call>` is one added token with `special: false`, so detection is by string.

## Scope

**In scope:**

- `src/handlers/hermes-json.ts` with presets `qwen3`, `qwen2.5`, `hermes`, `smollm3`, `granite4` for the per-model differences (tool list wrapper, result role, thinking switch).
- Parser: repeated `<tool_call>` blocks give parallel calls; a tag-less `{name, arguments}` object as the whole reply counts as a call under the same D12 guard as B4.

**Out of scope** (name the todo that covers it):

- Constraints (B5b).

## Target files

| File | Change |
|---|---|
| `src/handlers/hermes-json.ts` | (new) |
| `test/handlers/hermes-json.test.ts` | (new) |
| `test/fixtures/outputs/hermes-json/*.json` | (new) recorded Qwen3 and SmolLM3 outputs |

## Steps

- [ ] Port the Qwen3 and SmolLM3 writers from the spike.
- [ ] Add presets for Qwen2.5, Hermes and Granite 4 from their pinned templates (pin Granite 4's in this PR if B3 did not).
- [ ] Write the streaming parser on B2's holdback.
- [ ] Test each preset's prompt against the oracle.

## Real-model tests (plan D14)

Add cases to `test/real/` that send this handler's rendered prompt to Qwen3 0.6B and Qwen2.5 0.5B on the CPU tier (C1), with greedy decoding, for: no tools; one call; two parallel calls where the family allows; a result followed by a final answer. Assert on parsed structure: the call's name, that its arguments pass the tool's schema, and that no tag leaks into content. Record every output as a fixture. Add the same cases to C2's WebLLM suite once C2 exists.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Two `<tool_call>` blocks | two calls, indices 0 and 1 |
| Text, then a call | content then one call |
| `<tool_call>` with invalid JSON inside | `unparseable` diagnostic; content keeps nothing of the tag |
| `<tool_call>` split across deltas at every position | same result as unsplit |
| SmolLM3 history with prior calls | rendered as its template renders them (its template drops assistant `tool_calls`) |

## Acceptance criteria

Each preset's prompt equals the oracle render for three conversations (no tools, one call with result, two parallel calls); recorded outputs parse as expected.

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

Granite 4 and Hermes 3 3B are untested on real hardware; their registry entries stay unmeasured until M3b.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
