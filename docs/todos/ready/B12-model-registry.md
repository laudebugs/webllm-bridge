# B12: Add the model registry

| Field | Value |
|---|---|
| ID | `B12` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D4, D5 |
| Depends on | B6, B7, B8 |
| ADRs | None |
| Branch | `feat/b12-model-registry` |
| PR title | `feat(registry): add model entries with handler, strategy and licence` |
| Size | S |
| PR | — |

## Goal

A model registry maps WebLLM model ids to what the bridge needs: the handler and preset, the default strategy, the thinking setting, the context window and the licence. Callers pass a model id and get the right behaviour; unknown ids need an explicit handler.

## Context

- Plan D4, D5 and the licence question in §6: the owner decides which families are listed before this todo merges.
- WebLLM 0.2.89's prebuilt list has about 30 models of 4B or less ([report](../../research/open-model-tool-calling/README.md#webllms-tool-path-is-a-hermes-only-gate-but-its-lower-layers-are-open)).

## Scope

**In scope:**

- `src/registry.ts`: `ModelEntry { id, handler, preset, strategy: 'envelope' | 'native', thinking, contextWindow, licence, measured?: { passRate, runs, date, setup } }`, `resolveModel(id, overrides?)`, `registerModel(entry)`.
- Entries for the Qwen3, Qwen3.5, Qwen2.5, SmolLM3, MiniCPM5, Ministral 3 and LFM2.5 builds in WebLLM 0.2.89 that the owner approves, each with `measured` left empty until M3.
- Qwen3 1.7B and 4B default to `envelope` with the `qwen` preset, since that is what passed.

**Out of scope** (name the todo that covers it):

- Llama, Gemma, Phi and Hermes entries, unless the owner approves them.

## Target files

| File | Change |
|---|---|
| `src/registry.ts` | (new) |
| `src/registry-data.ts` | (new) the entries |
| `test/registry.test.ts` | (new) |

## Steps

- [ ] Ask the owner which licence families to list; record the answer in their words in the PR.
- [ ] Write the registry and entries from WebLLM 0.2.89's `prebuiltAppConfig`.
- [ ] Test that every entry's handler and preset exist and every id is in WebLLM 0.2.89's list.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Unknown model id with no handler given | `BridgeError` naming the id and how to register one |
| Override `strategy: 'native'` for Qwen3 | native hermes-json used |
| Entry id not in WebLLM's list | test fails |

## Acceptance criteria

Every entry resolves to an existing handler and preset, and its id is a WebLLM 0.2.89 prebuilt id.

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

Licence terms are the owner's decision; this todo cannot merge without it.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
