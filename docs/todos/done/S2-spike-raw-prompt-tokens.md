# S2: Find out whether WebLLM's raw-prompt path keeps special tokens whole

| Field | Value |
|---|---|
| ID | `S2` |
| Status | `done` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D3 |
| Depends on | S1 |
| ADRs | None |
| Branch | `spike/s2-raw-prompt-tokens` |
| PR title | `docs(spike): measure raw-prompt tokenization in WebLLM 0.2.89` |
| Size | S |
| PR | [#15](https://github.com/laudebugs/webllm-bridge/pull/15) |

## Goal

Answer three questions that decide plan D3, on a real WebGPU machine: does `engine.completions.create({ prompt })` tokenize special-token strings such as `<|im_start|>` and `<tool_call>` as single tokens; does it prepend BOS; and do `stop` strings and `stop_token_ids` end generation where the chat path ends it.

## Context

- [Report, open question 1](../../research/open-model-tool-calling/README.md#open-questions): if raw prompts keep special tokens whole, the bridge can render each official template exactly.
- WebLLM 0.2.89 added `engine.tokenize()`, which lets the spike compare token ids directly.
- buildanagent's `apps/manual/scripts/native-tokens-check.mjs` checked token boundaries on the chat path; reuse its approach.

## Scope

**In scope:**

- A spike page under `spikes/raw-prompt/` that loads Qwen3 1.7B, Qwen3.5 2B, SmolLM3 3B and Ministral 3 3B. For each model, the page renders one tool-using conversation with `@huggingface/jinja`, tokenizes it with `engine.tokenize()` and with the model's `tokenizer.json` through `@huggingface/tokenizers` or Transformers.js in Node, and records any mismatch.
- One generation per model through the raw path and the chat path with the same conversation, recording the first 20 token ids, the stop reason and `usage.extra` grammar timings.
- A report in `docs/research/raw-prompt-path/README.md` with the results and a recommendation for D3.

**Out of scope** (name the todo that covers it):

- Any library code: the spike stays in `spikes/` and is deleted or kept as a script, not shipped.

## Target files

| File | Change |
|---|---|
| `spikes/raw-prompt/` | (new) the spike page and a Node script for reference tokenization |
| `docs/research/raw-prompt-path/README.md` | (new) the report |
| `docs/research/raw-prompt-path/results.json` | (new) raw results |
| `docs/research/README.md` | add the topic row |
| `docs/plans/build-the-bridge.md` | update D3 with the outcome |

## Steps

- [x] Ask the owner to run the page on their WebGPU machine: this todo needs a browser with WebGPU and a model download of about 1–3 GB per model. Record the owner's typed yes before downloading.
- [x] Build the page with Vite; pin `@mlc-ai/web-llm` to 0.2.89.
- [x] Render the conversation with each model's pinned official template.
- [x] Compare token ids, BOS, stop behaviour and first tokens across the two paths.
- [x] Write the report; propose keeping or changing D3.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `<tool_call>` in a Qwen3 raw prompt | one token id 151657, or the report says otherwise |
| Template that already starts with BOS (Llama-style) | no double BOS |
| `stop: ["</tool_call>"]` | generation stops after the closing tag and the report records whether the stop string appears in the output |
| A model whose `stop_token_ids` differ from its template's end token (Qwen3.5 2B) | the report records which one ends generation |

## Acceptance criteria

The report answers all three questions for all four models with recorded token ids, and D3 in the plan states the decision.

## Tests

None in CI. The Node reference-tokenization script has one Vitest test that runs on a committed fixture.

## Verification

```sh
pnpm --filter ./spikes/raw-prompt dev   # owner, on a WebGPU machine
make check
make test
```

## Docs to update

The report, the research index and plan D3.

## Risks and open questions

Needs the owner's hardware and time. If the raw path is broken, D3 stays on the chat path and B3 tests the chat-path prompt only.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [x] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [x] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [x] `/writing-review` run on any prose
- [x] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record (2026-12-06)

**Outcome:** WebLLM 0.2.89's raw-prompt path tokenizes the official template exactly on all four models, adds no BOS, and honours stop strings. Plan D3 now says the bridge renders official templates itself and sends them raw. Report: [raw-prompt-path](../../research/raw-prompt-path/README.md).

**Owner decisions, in their words:** "yes to downloads, drive my Chrome" and "yes merge" (2026-12-06). Chrome first refused Cache Storage and IndexedDB for localhost; the owner changed the site-data setting ("allowed site data", then "added") before the run. My reading: the yes covered one run of the four models in the owner's Chrome, about 6–7 GB of downloads.

**What was built:**
- `spikes/raw-prompt/`: its own pnpm root with WebLLM 0.2.89, @huggingface/jinja 0.5.12, @huggingface/tokenizers 0.2.0 and Vite 8.3.8, all past the one-week age rule. `render.mjs` renders and tokenizes the reference prompts into `prompts.json`; `src/main.js` is the page; the dev server saves results.
- `docs/research/raw-prompt-path/`: the report, a 21-row fact-check and `results.json` from the run (Chrome 158, Apple GPU, 4.5 minutes).

**Changes from the Scope sketch:**
- Prompts are rendered in Node, not in the page, so the page only runs WebLLM. The reference ids come from each upstream repo's own `tokenizer.json`, not the MLC copy.
- Two @huggingface/jinja gaps needed workarounds: `strftime_now` cannot be overridden, so the call is renamed to a fixed-date function; objects have no `string` filter, so SmolLM3's tools are passed as Python reprs.
- The reference test uses `node:test` (4 tests), not Vitest, so the spike needs no test runner. The Verification command `pnpm --filter ./spikes/raw-prompt dev` cannot work, because the repo root has no workspace; run `pnpm dev` inside the spike folder.
- The spike also measured streaming with usage, `interruptGenerate()` and an early `break`, which the WebLLM engine needs for a raw-prompt mode.

**Left open:**
- Which rule ended Qwen3.5's generation: the stop string `<|im_end|>` is the likely cause, but only `finish_reason` was recorded.
- No Llama-family template ran; Ministral is the only BOS-writing template tested.
- The first 20 ids re-tokenize the reply text, not the sampled ids.
- Constraints (`response_format`, `grammar`, `structural_tag`) on the raw-prompt path are untested.

**Reviews:** `/code-review` high (spec 4 important and 4 nits; standards 3 important, 3 nits and 6 bugs), readability 8 findings and 3 nits, `/writing-review` 10 findings. Fixed in their commits, or recorded above as open. A second, lighter review followed.
