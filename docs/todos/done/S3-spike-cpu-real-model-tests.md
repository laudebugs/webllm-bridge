# S3: Choose the CPU engine for real-model tests in CI

| Field | Value |
|---|---|
| ID | `S3` |
| Status | `done` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D14 |
| Depends on | S1 |
| ADRs | 0003 (new, Accepted) |
| Branch | `spike/s3-cpu-engine` |
| PR title | `docs(spike): choose a CPU engine for real-model tests in CI` |
| Size | S |
| PR | [#4](https://github.com/laudebugs/webllm-bridge/pull/4) |

## Goal

Every pull request must test our prompts and parsers against real open models, and a normal CI runner cannot run WebLLM. This spike picks the CPU engine that runs the same model families in CI, and measures whether a useful test set fits a GitHub-hosted runner's time, disk and memory.

## Context

- 2026-12-05: headless Chromium 158 with SwiftShader gives a WebGPU adapter without `shader-f16`; WebLLM 0.2.89 loaded Qwen3-0.6B-q4f32_1 and SmolLM2-360M-q4f32_1 on it, then lost the GPU device as soon as generation started; each try took about 7 minutes. Only the `q4f32` builds can even load there. So CI needs a CPU engine.
- llama.cpp (MIT) runs GGUF builds on CPU, takes a raw prompt, and supports GBNF and lazy grammars ([report, prior art](../../research/open-model-tool-calling/README.md#llamacpp-vllm-and-ollama-already-solved-the-per-family-registry)). Transformers.js 4.x runs ONNX builds on CPU in Node.
- The owner chose CPU tests in CI on every PR, plus WebLLM on a self-hosted GPU runner (2026-12-06).

## Scope

**In scope:**

- Compare `node-llama-cpp` (Node binding), a pinned `llama-server` binary driven over HTTP, and Transformers.js in Node, on: install size and time, a raw-prompt API, greedy determinism across two runs, GGUF or ONNX availability for each family the registry targets, and licences.
- For the winner, measure on a GitHub-hosted `ubuntu-latest` runner: model download size and cache hit, load time, and tokens per second for Qwen3 0.6B, Qwen3.5 0.8B, SmolLM2 360M, LFM2.5 350M and Llama 3.2 1B at Q4_K_M.
- Estimate a per-PR budget: which models and how many cases fit in 10 minutes of CI.
- A report in `docs/research/cpu-real-model-tests/README.md` and an ADR draft for the choice.

**Out of scope** (name the todo that covers it):

- The test tier itself (C1).

## Target files

| File | Change |
|---|---|
| `spikes/cpu-engine/` | (new) the comparison scripts |
| `docs/research/cpu-real-model-tests/README.md` | (new) the report |
| `docs/decisions/0003-cpu-engine-for-real-model-tests.md` | (new) ADR, accepted by the owner on 2026-12-06 |
| `docs/research/README.md, docs/decisions/README.md` | add the rows |
| `.github/workflows/spike-cpu-engine.yml` | (new, deleted after the spike) the runner measurement; kept as `spikes/cpu-engine/runner-workflow.yml` |

## Steps

- [x] Install each candidate in `spikes/cpu-engine/`; record install size and time.
- [x] Run the same raw prompt twice with greedy decoding on each; compare outputs.
- [x] List GGUF and ONNX builds for each registry family with their source repo and licence.
- [x] Run the winner on a hosted runner through a temporary workflow; record the numbers.
- [x] Write the report and the ADR.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A family with no GGUF or ONNX build | the report lists it; C1 covers it only through C2 |
| Two greedy runs differ | the report says so and C1 asserts on parsed structure, not exact text |
| A model whose GGUF tokenizer differs from its WebLLM build | noted; C1 compares rendered prompts as text, not token ids |

## Acceptance criteria

The report names one engine with measured numbers on a hosted runner, and the ADR is drafted.

## Tests

None in CI beyond the temporary workflow.

## Verification

```sh
node spikes/cpu-engine/compare.mjs
make check
make test
```

## Docs to update

The research and decisions indexes.

## Risks and open questions

CPU models use different quantization and kernels from WebLLM's MLC builds, so they test prompt and parser compatibility, not WebLLM's pass rate.

## Definition of done

- [x] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [x] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [x] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added

## Implementation Record (2026-12-06)

**Outcome:** llama-server pinned to build tag b12359 won, and the owner accepted ADR 0003 on 2026-12-06, so C1 can start. node-llama-cpp lost on install size and control, not on output. Transformers.js lost on both, because its ONNX q4 weights changed Qwen3 0.6B's reply.

**What was built:**
- `spikes/cpu-engine/`: a comparison with its own pnpm root. It renders each model's raw prompt once from its own chat template, sends the same text to node-llama-cpp 3.22.4, llama-server b12359 (the llama.cpp v1.0.0 commit) and Transformers.js 4.3.2, and runs each case twice with greedy decoding. Five models are pinned to Hugging Face commits and SHA-256 hashes.
- The results: one 4-vCPU container run, and log extracts of five completed GitHub-hosted runner runs (47594086389, 47597665061, 47600412497, 47603044539 and, on the public repository's 4-vCPU runner, 47655616627).
- The report, `docs/research/cpu-real-model-tests/README.md`, with a 163-row fact-check log (135 confirmed, 23 corrected, 3 unverified, 2 not factual claims).
- ADR 0003, accepted on 2026-12-06: pin llama-server to a llama.cpp build tag and assert on parsed structure.

**The BOS correction:** code review found that both llama.cpp engines added a second BOS token to the prompts of LFM2.5 350M and Llama 3.2 1B, whose templates already write one. Commit `1cadd37` fixed the engines and made every run record `promptEvaluated`. The container was rerun and run 4 (47603044539) is the first runner run with one BOS. Runs 1 to 3 stay as records, with their LFM2.5 and Llama 3.2 text marked as affected.

The report, ADR 0003 and the fact-check log are corrected: the Transformers.js differences for those two models came from the BOS, not from quantization, and the Llama 3.2 JSON-shape change across CPUs appeared only with the doubled BOS. Run 4 also tested the thread explanation: with threads set, node-llama-cpp took 93 to 99 percent of llama-server's time on the same CPU. ADR 0003 adds a rule for C1: send the prompt as token ids and check `timings.prompt_n`.

**Deviations from the sketch:**
- All three engines ran on the runner, not only the winner, because speed was the open question.
- The workflow moved to `spikes/cpu-engine/runner-workflow.yml` as a record instead of being deleted outright, so the report's link to it keeps working.
- `actions/cache` was pinned by commit (v6.1.0) in the temporary workflow rather than added to `actions.lock`, because the workflow never reaches `main` as a live workflow.

**Edge cases:**
- No family lacks a GGUF build. Five lack an ONNX q4 build that Transformers.js finds, which counts against Transformers.js, not C1.
- Two greedy runs never differed within one machine. The same binary did give different text on two runner CPUs, so C1 asserts on parsed structure.
- No GGUF tokenizer differed: all five models gave identical prompt token ids in all three engines. C1 still compares rendered prompts as text.

**The public-runner remeasure:** once the repository went public, run 5 measured llama-server at a mean of 0.98 seconds per case on the 4-vCPU runner (an EPYC 9V74), so about 580 cases fit in ten minutes. ADR 0003 now plans about 170 cases per job with a per-job time cap, instead of 100. Those 170 fit even at the slowest mean measured on any runner (3.3 seconds per case on the 7763).

**Still open:**
- Whether llama.cpp v1.0.0 loads the MiniCPM5, Gemma 4 and Granite 4 GGUFs. C1 checks each family.
- The EPYC 9V45 has no run with one BOS, so whether Llama 3.2 1B differs on that CPU with one BOS is unknown. The runner draws saw three CPUs (7763, 9V45 and 9V74), and a 4-vCPU 7763 has not been measured.
