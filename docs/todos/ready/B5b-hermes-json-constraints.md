# B5b: Constrain hermes-json replies with structural tags

| Field | Value |
|---|---|
| ID | `B5b` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D5, D6 |
| Depends on | B5a |
| ADRs | None |
| Branch | `feat/b5b-hermes-json-constraints` |
| PR title | `feat(handlers): add structural-tag constraints for hermes-json` |
| Size | S |
| PR | — |

## Goal

Build the `structural_tag` constraint for hermes-json for each tool choice: lazy for `auto` (free text until `<tool_call>`, then the tool's schema), hard for `required` and for a named tool, and limited to one call when parallel calls are off.

## Context

- WebLLM 0.2.89 accepts `response_format: { type: "structural_tag" }`; web-xgrammar 0.1.27's formats include `triggered_tags`, `tag`, `json_schema` and `tags_with_separator` ([notes/webllm.md](../../research/open-model-tool-calling/notes/webllm.md)).
- Two 2026 papers report that hard constraints lower accuracy on small models, so `auto` keeps a free answer path ([report](../../research/open-model-tool-calling/README.md#constrained-decoding-helps-format-but-can-cost-accuracy-and-small-model-evidence-is-thin)).
- buildanagent's native bridge has a Hermes forced-choice tree to start from.

## Scope

**In scope:**

- `constraint(tools, choice, { parallel })` on the hermes-json handler, returning the tag tree as data.
- A Node check that each tree compiles with web-xgrammar's `compileStructuralTag`, if its WASM build loads in Node; if it does not, the check runs in B9's owner check and the PR says so.

**Out of scope** (name the todo that covers it):

- Constraints for other handlers (their own todos).

## Target files

| File | Change |
|---|---|
| `src/handlers/hermes-json.ts` | add `constraint()` |
| `test/handlers/hermes-json-constraint.test.ts` | (new) |

## Steps

- [ ] Write the tree for `auto`, `required`, a named tool and `parallel: false`.
- [ ] Snapshot each tree; check each compiles.

## Real-model tests (plan D14)

Constraints need WebLLM's xgrammar, so their real-model cases go in C2's WebLLM suite: for Qwen3 1.7B, `auto` with a prose question (expects an answer), `auto` with a tool question (expects a call), `required` and a named tool. Until C2 runs, the PR records these as pending.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `tool_choice: none` | no constraint (the planner drops the tools) |
| Named tool absent from the list | error naming it |
| `parallel: false` with `required` | exactly one tag, no repetition |

## Acceptance criteria

Snapshots for every choice; each tree compiles, or the PR records why the compile check moved to B9.

## Tests

Vitest, at least 10 cases.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

If the web build cannot compile a tree that Python xgrammar accepts, record the difference and fall back to `grammar` (EBNF).

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
