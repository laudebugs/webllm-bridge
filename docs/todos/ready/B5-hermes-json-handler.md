# B5: Add the hermes-json handler

| Field | Value |
|---|---|
| ID | `B5` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D4, D5 |
| Depends on | B2, B3 |
| ADRs | None |
| Branch | `feat/b5-hermes-json` |
| PR title | `feat(handlers): add the hermes-json format handler` |
| Size | M |
| PR | — |

## Goal

Most small tool-capable models (Qwen2.5, Qwen3, Hermes, SmolLM3 in XML-tools mode, Granite 4) call tools as `<tool_call>{"name":…,"arguments":{…}}</tool_call>` and take results in `<tool_response>`. This handler renders that prompt, parses those calls while streaming, and builds the lazy `structural_tag` constraint.

## Context

- [Report, format families](../../research/open-model-tool-calling/README.md#open-models-use-seven-tool-call-formats-that-need-four-or-five-parsers), family A.
- buildanagent's `apps/manual/spikes/tool-calling/native-bridge.ts` has the Qwen3 and SmolLM3 writers and the Hermes forced-choice tree.
- `<tool_call>` is one added token with `special: false`, so detection is by string.

## Scope

**In scope:**

- `src/handlers/hermes-json.ts` with presets `qwen3`, `qwen2.5`, `hermes`, `smollm3`, `granite4` for the per-model differences (tool list wrapper, result role, thinking switch).
- Constraint for `auto`: `triggered_tags` with trigger `<tool_call>`, one tag per tool whose body is that tool's `{name, arguments}` JSON schema, free text elsewhere. For `required`: the same tags with no free path. For a named tool: one tag.
- Parser: repeated `<tool_call>` blocks give parallel calls; a tag-less `{name, arguments}` object as the whole reply counts as a call.

**Out of scope** (name the todo that covers it):

- qwen-xml (B6); tool choice planning (B8) only consumes `constraint()`.

## Target files

| File | Change |
|---|---|
| `src/handlers/hermes-json.ts` | (new) |
| `test/handlers/hermes-json.test.ts` | (new) |
| `test/fixtures/outputs/hermes-json/*.json` | (new) recorded Qwen3 and SmolLM3 outputs |

## Steps

- [ ] Port the Qwen3 and SmolLM3 writers from the spike.
- [ ] Add presets for Qwen2.5, Hermes and Granite 4 from their pinned templates (add those templates to B3's fixtures in this PR if missing).
- [ ] Write the streaming parser on B2's holdback.
- [ ] Write the `structural_tag` builder for `auto`, `required` and named choice.
- [ ] Test each preset's prompt against the oracle.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Two `<tool_call>` blocks | two calls, indices 0 and 1 |
| Text, then a call | content then one call |
| `<tool_call>` with invalid JSON inside | `unparseable` diagnostic; content keeps nothing of the tag |
| `<tool_call>` split across deltas at every position | same result as unsplit |
| SmolLM3 history with prior calls | rendered as its template renders them (its template drops assistant `tool_calls`) |

## Acceptance criteria

Each preset's prompt equals the oracle render for at least three conversations (no tools, one call with result, two parallel calls). Recorded outputs parse as expected.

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

Granite 4 and Hermes 3 3B are untested on real hardware; their presets ship marked unmeasured in B12.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
