# B7: Add the mistral-bracket and pythonic handlers

| Field | Value |
|---|---|
| ID | `B7` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D4 |
| Depends on | B5b, M0 |
| ADRs | None |
| Branch | `feat/b7-mistral-pythonic` |
| PR title | `feat(handlers): add mistral-bracket and pythonic handlers` |
| Size | M |
| PR | — |

## Goal

**Release: 0.2.** Plan §5 moved this todo out of 0.1; start it after R1 unless M0 or M3b says otherwise.

Ministral 3 calls tools as `[TOOL_CALLS]name[ARGS]{json}` and takes results in `[TOOL_RESULTS]…[/TOOL_RESULTS]`; LFM2 and LFM2.5 write Python calls such as `<|tool_call_start|>[f(a='x')]<|tool_call_end|>`. This todo adds both handlers, including a small parser for the Python call subset.

## Context

- Families D and E in the [report](../../research/open-model-tool-calling/README.md#open-models-use-seven-tool-call-formats-that-need-four-or-five-parsers).
- Ministral 3 3B finished 57% on the envelope and failed mostly at approval pauses; LFM2.5 1.2B finished 0%. Neither has been tried in its own format.
- Whether `[ARGS]` is a special token is unverified ([report, §format families](../../research/open-model-tool-calling/README.md#open-models-use-seven-tool-call-formats-that-need-four-or-five-parsers)).

## Scope

**In scope:**

- `src/handlers/mistral-bracket.ts`.
- `src/handlers/pythonic.ts` with presets `lfm2` and `lfm2.5`, and a parser for a list of calls with keyword arguments whose values are Python literals (strings with either quote, numbers, `True`/`False`/`None`, lists, dicts). Anything else is `unparseable`.
- Constraints for both: a `grammar` (EBNF) per tool set, triggered where `triggered_tags` allows.

**Out of scope** (name the todo that covers it):

- SmolLM3's `python_tools` mode, Gemma's call DSL and Llama JSON (later todos after live checks).

## Target files

| File | Change |
|---|---|
| `src/handlers/mistral-bracket.ts` | (new) |
| `src/handlers/pythonic.ts` | (new) |
| `src/handlers/python-literal.ts` | (new) the literal parser |
| `test/handlers/*.test.ts` | (new) |

## Steps

- [ ] Write each handler from its pinned template.
- [ ] Write the literal parser with tests for each literal type and for rejection of expressions.
- [ ] Build the grammars.
- [ ] Oracle tests for each preset.
- [ ] Add the registry entries for each preset.

## Real-model tests (plan D14)

Add cases to `test/real/` that send this handler's rendered prompt to LFM2.5 350M and Ministral 3 3B (nightly only if it exceeds the per-PR budget) on the CPU tier (C1), with greedy decoding, for: no tools; one call; two parallel calls where the family allows; a result followed by a final answer. Assert on parsed structure: the call's name, that its arguments pass the tool's schema, and that no tag leaks into content. Record every output as a fixture. Add the same cases to C2's WebLLM suite once C2 exists.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `[f(a='x'), g()]` | two calls |
| `f(a=1+2)` | `unparseable`: expressions are not literals |
| `[TOOL_CALLS]f[ARGS]{` cut at length | `unparseable` with raw text |
| Python string with escaped quote | parsed correctly |
| LFM2.5 template without tool-list tokens | rendered as its template does |

## Acceptance criteria

All presets match the oracle on three conversations each; the literal parser passes at least 20 cases.

## Tests

Vitest, at least 35 cases across both handlers.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

No recorded outputs exist yet for these formats; this todo records them on the CPU tier before writing parser tests, so no parser fixture is hand-written.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
