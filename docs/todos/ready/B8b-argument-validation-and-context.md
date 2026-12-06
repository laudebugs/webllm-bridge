# B8b: Validate tool arguments and check the context window

| Field | Value |
|---|---|
| ID | `B8b` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D6 |
| Depends on | B8a |
| ADRs | None |
| Branch | `feat/b8b-validation-context` |
| PR title | `feat(core): validate tool arguments and check the context window` |
| Size | S |
| PR | — |

## Goal

Lazy constraints on `auto` and tolerant parsing can let through arguments that do not match a tool's schema. This todo validates every call's arguments against its tool's JSON schema and reports a mismatch as a `bad-arguments` diagnostic. It also refuses a prompt that will not fit the engine's context window before generating.

## Context

- Plan D6. SmolLM3 overflowed a 4,096-token context in buildanagent's runs.
- Most WebLLM models in the registry have a 4,096-token context ([report](../../research/open-model-tool-calling/README.md#webllms-tool-path-is-a-hermes-only-gate-but-its-lower-layers-are-open)).

## Scope

**In scope:**

- `src/validate.ts`: a small JSON-schema validator for the subset OpenAI tool schemas use (`type`, `properties`, `required`, `enum`, `items`, `additionalProperties`, `anyOf`), or a dependency if one is small, MIT-compatible and tree-shakable; write an ADR if you add a dependency.
- Option `onInvalidArguments: 'error' | 'pass'` (default `'error'`): `'error'` ends the call with a `bad-arguments` diagnostic and finish reason `stop`; `'pass'` forwards the call and attaches the diagnostic.
- Context check with the engine's tokenizer when it has one (`engine.tokenize()` in WebLLM 0.2.89), else a character estimate with a stated margin; when the prompt does not fit, throw `BridgeError('context-overflow')`.

**Out of scope** (name the todo that covers it):

- Repair or retry (a later todo, if M3b shows it would pay).

## Target files

| File | Change |
|---|---|
| `src/validate.ts` | (new) |
| `src/planner.ts` | call validation and the context check |
| `test/validate.test.ts, test/context.test.ts` | (new) |

## Steps

- [ ] Write the validator and its tests against each schema keyword.
- [ ] Wire it into the planner after parsing.
- [ ] Write the context check.

## Real-model tests (plan D14)

On the CPU tier, send Qwen3 0.6B a prompt whose tool has a strict schema (an `enum` and an integer field) and record whether its real calls pass validation; the test asserts that every call either passes or is reported as `bad-arguments`, never forwarded silently. Check the context guard with a real tokenizer: render a conversation one turn longer than the model's window and assert `context-overflow` before generation.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Missing required argument | `bad-arguments` naming it |
| Extra argument with `additionalProperties: false` | `bad-arguments` |
| Integer schema, model sends `"42"` | `bad-arguments` (no coercion) |
| Prompt 10 tokens over the window | `context-overflow` before generation |

## Acceptance criteria

Every edge case is tested; invalid arguments never reach the caller as a clean call under the default option.

## Tests

Vitest, at least 20 cases.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

A hand-written validator may miss schema keywords callers use; unknown keywords are ignored and listed in the README.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
