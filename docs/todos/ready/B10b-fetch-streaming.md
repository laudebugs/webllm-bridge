# B10b: Stream text and tool-call arguments as they arrive

| Field | Value |
|---|---|
| ID | `B10b` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D8 |
| Depends on | B10a |
| ADRs | None |
| Branch | `feat/b10b-fetch-streaming` |
| PR title | `feat(fetch): stream text and tool arguments incrementally` |
| Size | M |
| PR | — |

## Goal

Make `createFetch()` stream: text goes out as soon as the parser releases it, and tool-call arguments stream as fragments where the format allows. Prove with recorded outputs that no partial call tag or envelope JSON ever reaches `content`, and run end-to-end compatibility suites with the client libraries.

## Context

- buildanagent's shim fakes streaming; plan D8 asks for real streaming.
- B2's holdback and B4's incremental JSON string reader make it possible.

## Scope

**In scope:**

- Incremental emission from the parser's events through `translate()`.
- Argument fragments: hermes-json streams the arguments object as it arrives once the name is known; the envelope emits the call whole (its name may come after its arguments in the JSON).
- `test/compat/`: end-to-end suites with `openai`, `@ai-sdk/openai` (`.chat(id)`, `streamText` and a two-step tool loop), `@langchain/openai` and `@openai/agents` (`OpenAIChatCompletionsModel`) against the fake engine with one-character deltas.

**Out of scope** (name the todo that covers it):

- A native AI SDK provider (B11, 0.2).

## Target files

| File | Change |
|---|---|
| `src/fetch.ts` | incremental emission |
| `test/fetch-streaming.test.ts` | (new) leak tests on every recorded output |
| `test/compat/*.test.ts` | (new) |

## Steps

- [ ] Wire incremental events through the route.
- [ ] Write the leak test: replay every recorded output at delta sizes 1, 3 and 17 and check that `content` never contains an opener or envelope JSON.
- [ ] Write the four compatibility suites.

## Real-model tests (plan D14)

On the CPU tier, run the four client compatibility suites a second time with C1's engine and Qwen3 0.6B in place of the fake engine, streaming for real, and run the leak test on every output recorded during that run. C2 runs the same suites through WebLLM.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Envelope answer streamed one character at a time | client sees the text grow; no `{"type"` in content |
| hermes-json text then a call | text deltas, then the call; no `<tool_call` in content |
| Abort mid-argument | stream closes cleanly; no partial call delivered as complete |

## Acceptance criteria

Leak tests pass on every recorded output at all three delta sizes; the four compatibility suites pass.

## Tests

Vitest, the leak tests plus the four suites.

## Verification

```sh
make check
make test
```

## Docs to update

README section on streaming behaviour per strategy (draft; R1 finalises).

## Risks and open questions

Client libraries may buffer differently; the compatibility suites pin their versions.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
