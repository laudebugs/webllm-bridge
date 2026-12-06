# B6: Add the qwen-xml handler with its MiniCPM5 variant

| Field | Value |
|---|---|
| ID | `B6` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D4 |
| Depends on | B5b, M0 |
| ADRs | None |
| Branch | `feat/b6-qwen-xml` |
| PR title | `feat(handlers): add the qwen-xml format handler` |
| Size | M |
| PR | — |

## Goal

**Release: 0.2.** Plan §5 moved this todo out of 0.1; start it after R1 unless M0 or M3b says otherwise.

Qwen3.5 calls tools as `<tool_call><function=NAME><parameter=P>value</parameter></function></tool_call>`, and MiniCPM5 uses a close cousin, `<function name="N"><param name="P">v</param></function>` with CDATA. This handler covers both, including turning XML parameter text back into JSON values typed by the tool's schema.

## Context

- Family B in the [report](../../research/open-model-tool-calling/README.md#open-models-use-seven-tool-call-formats-that-need-four-or-five-parsers).
- buildanagent's native bridge has both writers and parsers; MiniCPM5 finished 13 of 19 on that bridge's screen.
- xgrammar's structural-tag formats include `qwen_xml_parameter` ([notes/webllm.md](../../research/open-model-tool-calling/notes/webllm.md)).

## Scope

**In scope:**

- `src/handlers/qwen-xml.ts` with presets `qwen3.5` and `minicpm5`.
- Value typing: a parameter whose schema type is number, integer, boolean, array or object is parsed as JSON; a string stays text; CDATA is unwrapped.
- Constraint: `triggered_tags` on `<tool_call>` (Qwen3.5) or `<function` (MiniCPM5), using `qwen_xml_parameter` if web-xgrammar 0.1.27 accepts it, otherwise a `grammar` per tool.

**Out of scope** (name the todo that covers it):

- Any other XML family.

## Target files

| File | Change |
|---|---|
| `src/handlers/qwen-xml.ts` | (new) |
| `test/handlers/qwen-xml.test.ts` | (new) |
| `test/fixtures/outputs/qwen-xml/*.json` | (new) |

## Steps

- [ ] Port the writers and parsers.
- [ ] Write value typing with a test per JSON type.
- [ ] Build the constraint; check it compiles with web-xgrammar's `compileStructuralTag` in Node if the WASM build loads there; if it does not, check it in B9's owner check and say so in the PR, as B5b does.
- [ ] Oracle tests for both presets.
- [ ] Rerun M1's `scripts/parser-recovery.ts` on the Qwen3.5 and MiniCPM5 failures and add the rows to its report.
- [ ] Add the registry entries for both presets.

## Real-model tests (plan D14)

Add cases to `test/real/` that send this handler's rendered prompt to Qwen3.5 0.8B and MiniCPM5 2B on the CPU tier (C1), with greedy decoding, for: no tools; one call; two parallel calls where the family allows; a result followed by a final answer. Assert on parsed structure: the call's name, that its arguments pass the tool's schema, and that no tag leaks into content. Record every output as a fixture. Add the same cases to C2's WebLLM suite once C2 exists.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Parameter with a multi-line string | kept verbatim, trimmed only of the one newline the template adds |
| Integer parameter `42` | JSON number 42 |
| Parameter not in the schema | kept as a string and flagged in diagnostics |
| CDATA containing `]]>` split | parsed correctly |
| Qwen3.5 2B's stop-token mismatch | documented in the preset; parser handles a trailing `<|im_end|>` in text |

## Acceptance criteria

Both presets match the oracle on three conversations each, and every recorded Qwen3.5 and MiniCPM5 output from buildanagent's native runs parses as that bridge parsed it.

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

If `qwen_xml_parameter` is unavailable in the web build, the grammar fallback is larger and may be slower to compile; M0 and M3b record grammar init time.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
