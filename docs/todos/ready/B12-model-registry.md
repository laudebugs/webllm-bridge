# B12: Add the model registry

| Field | Value |
|---|---|
| ID | `B12` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D1, D4, D5 |
| Depends on | B8a |
| ADRs | None |
| Branch | `feat/b12-model-registry` |
| PR title | `feat(registry): add model entries with handler, strategy and licence` |
| Size | S |
| PR | — |

## Goal

A model registry maps WebLLM model ids to what the bridge needs: the handler and preset, the default strategy, the thinking setting, the context window, the licence and the measured result. This todo adds the registry and the 0.1 entries; B6 and B7 add theirs.

## Context

- Plan D1, D4 and D5. The owner's licence decision is needed before this todo starts; ask it as soon as the plan is accepted.
- WebLLM 0.2.89's prebuilt list has about 30 models of 4B or less ([report](../../research/open-model-tool-calling/README.md#webllms-tool-path-is-a-hermes-only-gate-but-its-lower-layers-are-open)).

## Scope

**In scope:**

- `src/registry.ts`: `ModelEntry { id, handler, preset, strategy: 'envelope' | 'native', thinking, contextWindow, licence, measured?: { passRate, interval, runs, date, setup } }`, `resolveModel(id, { allowUnmeasured?, ...overrides })`, `registerModel(entry)`.
- Plan D1: `resolveModel` throws for an entry with no `measured` field unless `allowUnmeasured: true`, so code cannot use an unmeasured model by accident.
- 0.1 entries for the WebLLM 0.2.89 builds of Qwen3 (0.6B, 1.7B, 4B), Qwen2.5 (1.5B, 3B), SmolLM3 3B and, if the licence decision allows, Hermes-3-Llama-3.2-3B on hermes-json; and Qwen3.5 2B, MiniCPM5 2B and Ministral 3 3B on the envelope.
- Qwen3 1.7B and 4B default to `envelope` with the `qwen` preset, since that is what passed.

**Out of scope** (name the todo that covers it):

- qwen-xml, mistral and pythonic entries (B6, B7).

## Target files

| File | Change |
|---|---|
| `src/registry.ts` | (new) |
| `src/registry-data.ts` | (new) the entries |
| `test/registry.test.ts` | (new) |

## Steps

- [ ] Record the owner's licence decision in their words in the PR.
- [ ] Write the registry and entries from WebLLM 0.2.89's `prebuiltAppConfig`.
- [ ] Test that every entry's handler and preset exist and every id is in WebLLM 0.2.89's list.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Unknown model id with no handler given | `BridgeError` naming the id and how to register one |
| Unmeasured entry without `allowUnmeasured` | `BridgeError` naming the option |
| Override `strategy: 'native'` for Qwen3 | native hermes-json used |
| Entry id not in WebLLM's list | test fails |

## Acceptance criteria

Every entry resolves to an existing handler and preset, and its id is a WebLLM 0.2.89 prebuilt id.

## Tests

Vitest, at least 12 cases.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

None beyond the licence decision.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
