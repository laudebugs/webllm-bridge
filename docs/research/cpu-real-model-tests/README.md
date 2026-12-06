# llama-server pinned to a llama.cpp build tag is the CPU engine for real-model tests, and C1 must assert on parsed structure

**Pinned `llama-server`, driven over HTTP on loopback, should run the real-model tests that C1 adds to every pull request, and those tests must check parsed tool calls rather than exact text.** As of December 2026, llama-server from llama.cpp build b12359 ran five open models on a GitHub-hosted 2-vCPU runner at a mean of 1.3 to 3.4 seconds per short case, and a whole three-engine pass over five models took 128 seconds on the faster of the two CPUs we drew. The greedy text itself did not stay put: on the same prebuilt binary, Llama 3.2 1B answered with two different JSON shapes on two runner CPUs, and Qwen3 0.6B's plain answer changed between two builds of the same llama.cpp release.

Two rival engines lost on cost and control, not on output. node-llama-cpp matched llama-server's text and, once its thread count was set, its speed, but it installs 663 MB of binaries and left four threads on a two-vCPU runner by default, which made it about ten times slower. Transformers.js is the lightest npm install, yet its ONNX q4 weights changed what Qwen3 0.6B does, from a tool call to a prose answer. This report gives the measurements behind that choice, the model availability for each family the registry targets, a budget for a ten-minute job and the rules C1 should follow. The decision is drafted as [ADR 0003](../../decisions/0003-cpu-engine-for-real-model-tests.md), and every claim is logged in [the fact-check](fact-check-cpu-real-model-tests.md). The plan rule behind the work is D14 in [build-the-bridge.md](../../plans/build-the-bridge.md#4-decisions).

## Three engines ran identical raw prompts, so any difference comes from the engine

The spike renders each model's prompt once, from the model's own chat template, and sends the same text to every engine. Transformers.js's `apply_chat_template` does the rendering, with the tool definition passed in and, for Qwen3 and Qwen3.5, `enable_thinking` set to false ([`compare.mjs`](../../../spikes/cpu-engine/compare.mjs), [`engines.mjs`](../../../spikes/cpu-engine/engines.mjs), [`models.mjs`](../../../spikes/cpu-engine/models.mjs)). Each model gets two cases. In `call`, the user asks "What is the weather in Paris right now?" and a `get_weather` tool is offered. In `answer`, the user asks "What is 2 + 2? Reply with the number only." with the same tool still offered. Decoding is greedy (temperature 0, no repeat penalty, no sampling), capped at 96 new tokens, and each case runs twice.

The engines are node-llama-cpp 3.22.4 (MIT), llama-server and Transformers.js 4.3.2 (Apache-2.0). node-llama-cpp loads a prebuilt binary through npm, and its package pins llama.cpp release v1.0.0. llama-server comes from the same v1.0.0, which is commit `b1b770d` of 13 November 2026 and also carries the build tag b12359; llama.cpp is MIT-licensed. Transformers.js runs ONNX weights at dtype q4 on onnxruntime-node 1.30.0 (MIT). The five models, each pinned to a Hugging Face commit and a SHA-256 in `models.mjs`, are these:

| Model | GGUF repo (Q4_K_M) | File size | Licence |
|---|---|---|---|
| SmolLM2 360M Instruct | `bartowski/SmolLM2-360M-Instruct-GGUF` | 271 MB | Apache-2.0 |
| LFM2.5 350M | `LiquidAI/LFM2.5-350M-GGUF` | 229 MB | LFM Open License (`lfm1.0` on Hugging Face) |
| Qwen3 0.6B | `unsloth/Qwen3-0.6B-GGUF` | 397 MB | Apache-2.0 |
| Qwen3.5 0.8B | `unsloth/Qwen3.5-0.8B-GGUF` | 533 MB | Apache-2.0 |
| Llama 3.2 1B Instruct | `bartowski/Llama-3.2-1B-Instruct-GGUF` | 808 MB | Llama 3.2 community licence (`llama3.2`) |

Two machines produced results. A local container with 4 vCPUs (Intel Xeon at 2.30 GHz), 17 GB of RAM and Node 22.23.5 ran everything once, with llama-server built from source ([results](../../../spikes/cpu-engine/results/container-4vcpu-2026-12-06.json)). A GitHub-hosted `ubuntu-latest` runner ran it three more times through a temporary [workflow](../../../spikes/cpu-engine/runner-workflow.yml). The runner image was `ubuntu-26.04` version 20261129.15.1, with 2 vCPUs, 7 GB of RAM plus 2 GB of swap and 14 to 15 GB of free disk out of 72 GB. The repository was private. The runner's CPU changed from run to run, and that turned out to matter:

| Run | Runner CPU | llama-server | node-llama-cpp threads | Model cache | Outcome |
|---|---|---|---|---|---|
| [47593878501](https://github.com/laudebugs/webllm-bridge/actions/runs/47593878501) | AMD EPYC 9V74 | none: the v1.0.0 release has no Ubuntu binary | not reached | not reached | failed at the download step |
| [47594086389](https://github.com/laudebugs/webllm-bridge/actions/runs/47594086389) ([log extract](../../../spikes/cpu-engine/results/runner-47594086389.txt)) | AMD EPYC 7763 | built from source on the runner with `GGML_NATIVE=OFF`, 509 s | default | miss | passed |
| [47597665061](https://github.com/laudebugs/webllm-bridge/actions/runs/47597665061) ([log extract](../../../spikes/cpu-engine/results/runner-47597665061.txt)) | AMD EPYC 7763 | prebuilt b12359 | default: 4 | hit | passed |
| [47600412497](https://github.com/laudebugs/webllm-bridge/actions/runs/47600412497) ([log extract](../../../spikes/cpu-engine/results/runner-47600412497.txt)) | AMD EPYC 9V45 | prebuilt b12359 | one per CPU: 2 | hit | passed |

## Greedy decoding repeated exactly on every machine, and all three tokenizers agreed

Within one machine and one binary, greedy decoding never varied. All 30 engine, model and case combinations in the container gave the same text on both runs, and so did all 60 in each of the three runner runs, 210 pairs in all with no difference. The edge case "two greedy runs differ" therefore did not occur in this form. It did occur across machines, which the next section covers.

The three tokenizers also agreed. For every model and case in the container run, the prompt's token ids were identical from node-llama-cpp (`model.tokenize(text, true)`), llama-server (`/tokenize` with `parse_special`) and Transformers.js (the tokenizer in each model's onnx-community repo, adding no special tokens). The prompts hold 169 and 174 tokens for Qwen3 0.6B, 288 and 293 for Qwen3.5 0.8B, 39 and 45 for SmolLM2 360M, 95 and 101 for LFM2.5 350M, and 192 and 197 for Llama 3.2 1B. On the runner, the logs record only the token counts, and the three engines agreed on those.

That result does not cover the third edge case, a GGUF tokenizer that differs from the model's WebLLM build. The spike compared GGUF tokenizers with Hugging Face's, not with MLC's. C1 should therefore compare rendered prompts as text and never as token ids, and S2 measures what WebLLM's raw-prompt path does with special tokens.

Two details of the rendered prompts matter to C1. SmolLM2 360M's template has no slot for tools, so its prompt shrinks to 39 tokens with no tool definition, and the model declines the weather request in every run. Llama 3.2's template writes the render date into the prompt ("Today Date: 06 Dec 2026"), taken from `strftime_now` when the caller passes no date, so the prompt changes from day to day unless the render fixes the date.

## Text differs across engines and across CPUs, but tool-call structure mostly survives

Across engines, the two llama.cpp engines produced identical text for all ten container cases. Transformers.js matched llama-server on only 3 of the 10, and two of the differences change behaviour. Qwen3 0.6B answered the weather case in prose ("The weather in Paris right now is sunny with a light breeze.") where both llama.cpp engines emitted `<tool_call>{"name": "get_weather", "arguments": {"city": "Paris"}}</tool_call>`. Llama 3.2 1B, given the arithmetic question, produced a tool call for New York where both llama.cpp engines dumped the tool definition as JSON. The rest were wording changes: LFM2.5 350M said "The number is 4." where llama.cpp said "2", and Qwen3.5 0.8B added a trailing newline. ONNX q4 weights and GGUF Q4_K_M are different quantizations run by different kernels, which is the likely cause, but the spike did not test that.

Across machines, the same prompt on the same engine gave different text on different CPUs and builds. The three cases below changed, and each cell is llama-server's output:

| Case | Container (built from source, native) | Run 1 (7763, built from source, no native) | Run 2 (7763, prebuilt b12359) | Run 3 (9V45, prebuilt b12359) |
|---|---|---|---|---|
| Qwen3 0.6B, `answer` | `4` | `2 + 2 = 4` | `4` | `4` |
| SmolLM2 360M, `call` | "…real-time access to current weather data…" | "…real-time capabilities to provide current weather updates…" | "…real-time access to current weather data…" | "…real-time capabilities to provide current weather updates…" |
| Llama 3.2 1B, `call` | `{"name": "get_weather", "parameters": {"city": "Paris"}}` | same as container | `{"type": "function", "function": "get_weather", "parameters": {"city": "Paris"}}` | same as container |

The same prebuilt b12359 binary and the same model therefore produced different text on the EPYC 7763 and the EPYC 9V45. node-llama-cpp's default-thread runs on the 7763 produced the same `"type": "function"` shape as llama-server there, and its run on the 9V45 produced the `"name"` shape. Within any one run, both passes agreed.

Tool-call structure held in every llama.cpp run for four of the five models. Qwen3 0.6B emitted a `<tool_call>` block with JSON, Qwen3.5 0.8B a `<tool_call><function=get_weather><parameter=city>` block, LFM2.5 350M the Python-style `[get_weather(city="Paris")]`, and SmolLM2 360M declined. Llama 3.2 1B is the exception, because its reply is bare JSON and the key that holds the function name moved between `"name"` and `"type": "function", "function"`. A parser that expects one shape fails on the other, and the `answer` case, where Llama 3.2 1B dumped the tool definition instead of answering, failed on every engine. Two lessons follow for C1. Assertions must check the parsed name and arguments, never the string. And a case on a model this small cannot gate a pull request on its own, since the model, not the code, can change shape between runners; its first job is to record what real replies look like.

The edge case "two greedy runs differ" is thus answered: they match on one machine and differ across machines, so C1 asserts on parsed structure, and the fixtures it records carry the engine build and the runner's CPU.

## llama-server matches node-llama-cpp's speed only when node-llama-cpp's threads are set

On the EPYC 7763, node-llama-cpp's defaults made it between 2 and 48 times slower than llama-server per case, and about 10 times slower on average. Per case, measured on the second run of each case in run 2, the mean was 34 seconds for node-llama-cpp against 3.3 seconds for llama-server, with the slowest node-llama-cpp case taking 94.9 seconds (Llama 3.2 1B's `answer`, capped at 96 tokens). The run log records `cpuMathCores` 1 and `maxThreads` 4 on a 2-vCPU machine. node-llama-cpp's typings say that without a GPU the limit defaults to the larger of the CPU's math cores and 4, and that a context's threads default to that limit, so the engine ran four threads on two CPUs.

Run 3 set both the Llama instance's `maxThreads` and the context's `threads` to the CPU count, and node-llama-cpp then matched llama-server within a quarter of a second on every case. Run 3 also moved to a faster CPU, however, and the spike did not rerun the 7763 with threads fixed. The thread setting is the best explanation, supported by the logged configuration, and it is not isolated by an experiment. The table gives each engine's seconds for the `call` and `answer` cases, second run, rounded to a tenth:

| Model | llama-server, 7763 | node-llama-cpp default, 7763 | llama-server, 9V45 | node-llama-cpp threads set, 9V45 |
|---|---|---|---|---|
| LFM2.5 350M | 0.9 and 0.7 | 12.2 and 2.4 | 0.4 and 0.3 | 0.4 and 0.2 |
| SmolLM2 360M | 1.6 and 0.8 | 78.7 and 14.8 | 0.8 and 0.4 | 0.9 and 0.4 |
| Qwen3 0.6B | 2.5 and 1.9 | 36.0 and 5.1 | 1.0 and 0.7 | 1.0 and 0.6 |
| Qwen3.5 0.8B | 4.9 and 3.9 | 62.9 and 7.8 | 2.1 and 1.5 | 2.1 and 1.3 |
| Llama 3.2 1B | 5.6 and 10.3 | 26.0 and 94.9 | 2.0 and 4.4 | 1.8 and 4.5 |

The runner's CPU also changed llama-server's own speed. Over the ten cases, its mean was 3.3 seconds on the 7763 and 1.4 seconds on the 9V45, where llama.cpp reported AVX-512 on the 9V45 and AVX2 without AVX-512 on the 7763. Because GitHub assigns the CPU, C1's time budget has to hold for the slow one. A whole second pass (three engines, five models, 20 generations per engine) took 897 to 908 seconds on the 7763, mostly in node-llama-cpp's default threads, and 128 seconds on the 9V45.

Prompt processing dominates short cases. In run 2, Qwen3.5 0.8B's `answer` case processed 293 prompt tokens and generated 2, in 3.9 seconds, while its `call` case processed 288 and generated 26 in 4.9 seconds. Those two points imply about 75 prompt tokens per second and about 22 generated tokens per second on the 7763. They are derived from two cases and are not a separate measurement, but they warn that a 1,000-token prompt with several tools could cost over ten seconds there.

Transformers.js was slower than llama-server on the 7763 (mean 5.0 seconds per case, 1.0 to 10.0 seconds) and about 1.3 times llama-server's mean on the 9V45 (1.8 against 1.4 seconds). Its loads took 0.9 to 7.2 seconds from disk, and the first load after a cache restore took 28.7 seconds (run 2) and 42.8 seconds (run 3) for Llama 3.2 1B. llama-server loads took 0.3 to 1.3 seconds on every machine.

## llama-server installs as one 23 MB tarball, and downloading the models beat restoring a cache

Installed alone with pnpm 10.34.9 on Linux x64, node-llama-cpp takes 663 MB of `node_modules`, because pnpm installs all of its binary packages: CUDA 211 MB, CUDA-ext 308 MB, Vulkan 52 MB, the plain x64 build 13 MB and the ARM builds. Transformers.js alone takes 473 MB, of which onnxruntime-node is 288 MB. Both together are 1.4 GB, and the three runner installs took 22 to 26 seconds. The spike lists node-llama-cpp, onnxruntime-node and protobufjs in `onlyBuiltDependencies`, because their postinstall scripts set up the binaries, and onnxruntime-node's postinstall downloads a GPU runtime from `api.nuget.org`, so the install needs that host reachable.

llama-server needs none of that. The b12359 Ubuntu tarball is 23,311,084 bytes (23.3 MB) and downloaded in 1 second on the runner, and it unpacks to 57 MB. Its `--version` prints `1.0.0-dev (build 12359, commit b1b770d90)`, which ties the binary to the v1.0.0 source. A macOS arm64 tarball exists for the same tag at 16.9 MB, which the owner's Mac needs. The cost is that the binary sits outside the lockfile. The v1.0.0 release itself carries no Ubuntu binary (the failed run found none, and its `nightly-tag.txt` names b12359), so C1 must pin the build tag and the tarball's SHA-256. Run 1 shows the alternative: building from source took 509 seconds on the runner. For the Ubuntu tarball, the SHA-256 computed on 6 December 2026 was `0bc1f091e8916102b6d8f2cf944233a620e90a0f856c72d0ce41150c65c2e72e`.

The models are the larger download. The five GGUF files total 2.2 GB, and run 1 fetched them from Hugging Face in 12.2 seconds (1.3 to 3.8 seconds each), checking each against its SHA-256. A cache of the GGUF and ONNX models together held 5.8 GB on disk, which compressed to 4.7 GB for upload, and it took 61 seconds to save after run 1. Restoring it took 60 seconds in run 2 and 107 seconds in run 3. The GGUF files alone were not cached separately, so a restore of only 2.2 GB is an estimate: at the observed rates it would take 23 to 41 seconds against about 12 for the download. C1 should therefore download pinned GGUF files with hash checks and keep a cache only if Hugging Face proves unreliable. The measurement was unauthenticated and ran in one afternoon, so it says nothing about Hugging Face rate limits under many parallel pull requests.

## Every registry family has a GGUF, and five have no ONNX q4 that Transformers.js finds

The table lists each family the plan's registry targets (D0 and D4 in [build-the-bridge.md](../../plans/build-the-bridge.md#4-decisions)), plus the spike's smallest models, with the Hugging Face repository checked on 6 December 2026. "ONNX q4" means a `model_q4.onnx` (or the family's equivalent) in the repository's `onnx/` folder, which is where Transformers.js looks by default.

| Family | GGUF Q4_K_M repo | Size | ONNX q4 | Licence |
|---|---|---|---|---|
| Qwen3 0.6B | `unsloth/Qwen3-0.6B-GGUF` | 397 MB | yes | Apache-2.0 |
| Qwen3 1.7B | `unsloth/Qwen3-1.7B-GGUF` | 1,107 MB | yes | Apache-2.0 |
| Qwen3 4B | `unsloth/Qwen3-4B-GGUF` | 2,497 MB | no: q4f16 only | Apache-2.0 |
| Qwen2.5 1.5B | `Qwen/Qwen2.5-1.5B-Instruct-GGUF` | 1,117 MB | yes | Apache-2.0 |
| Qwen2.5 3B | `Qwen/Qwen2.5-3B-Instruct-GGUF` | 2,105 MB | none found | `qwen-research` |
| Qwen3.5 0.8B | `unsloth/Qwen3.5-0.8B-GGUF` | 533 MB | yes | Apache-2.0 |
| Qwen3.5 2B | `unsloth/Qwen3.5-2B-GGUF` | 1,281 MB | yes | Apache-2.0 |
| SmolLM2 360M | `bartowski/SmolLM2-360M-Instruct-GGUF` | 271 MB | yes | Apache-2.0 |
| SmolLM3 3B | `ggml-org/SmolLM3-3B-GGUF` | 1,915 MB | yes | Apache-2.0 |
| Hermes 3 Llama 3.2 3B | `bartowski/Hermes-3-Llama-3.2-3B-GGUF` | 2,019 MB | none found | `llama3` |
| MiniCPM5 2B | `bartowski/MiniCPM5-2B-GGUF` | 1,616 MB | none found (a 1B exists) | Apache-2.0 |
| Ministral 3 3B 2512 | `unsloth/Ministral-3-3B-Instruct-2512-GGUF` | 2,146 MB | yes | Apache-2.0 |
| Llama 3.2 1B | `bartowski/Llama-3.2-1B-Instruct-GGUF` | 808 MB | yes | `llama3.2` |
| Llama 3.2 3B | `bartowski/Llama-3.2-3B-Instruct-GGUF` | 2,019 MB | yes | `llama3.2` |
| Gemma 3 1B | `ggml-org/gemma-3-1b-it-GGUF` | 806 MB | yes | `gemma` |
| LFM2.5 350M | `LiquidAI/LFM2.5-350M-GGUF` | 229 MB | yes | `lfm1.0` |
| LFM2.5 1.2B | `LiquidAI/LFM2.5-1.2B-Instruct-GGUF` | 731 MB | yes | `lfm1.0` |
| Gemma 4 E2B | `unsloth/gemma-4-E2B-it-GGUF` | 3,107 MB | yes | Apache-2.0 |
| Phi-4-mini | `unsloth/Phi-4-mini-instruct-GGUF` | 2,492 MB | yes | MIT |
| Granite 4.0 micro | `ibm-granite/granite-4.0-micro-GGUF` | 2,100 MB | file at the repo root, not in `onnx/` | Apache-2.0 |

The first edge case, a family with no GGUF or ONNX build, has no instance: all twenty rows have a GGUF. Four have no ONNX q4 that Transformers.js finds by default (Qwen3 4B, Qwen2.5 3B, Hermes 3 and MiniCPM5 2B), and Granite 4.0 micro has one in a non-default folder. Those gaps count against Transformers.js, not llama.cpp. A family would reach C2 alone only if llama.cpp cannot load its GGUF, and the spike loaded only the five models above. The spike did not load MiniCPM5, Gemma 4 or Granite 4, so C1 must check each one. Meta's and Google's own repositories are gated, so the table names ungated mirrors; the plan already records that CI downloads mirrors and notes the original repository.

## About 170 cases fit in ten minutes on the slow CPU, and about 410 on the fast one

The fixed cost of a job is about 40 seconds: roughly 3 seconds for checkout and Node setup, 22 to 26 seconds for installing the package (the spike installed both engines, so the package's own install is an estimate), 1 second for the llama-server tarball and about 12 seconds for the five GGUF downloads. Loading five models adds about 5 seconds, which leaves about 555 seconds of a ten-minute job. At the 7763's mean of 3.3 seconds per case, 555 seconds holds about 170 cases. At the 9V45's 1.35 seconds, it holds about 410.

C1 should plan for the slow CPU. That means about 100 cases with headroom, or roughly 20 cases for each of five models, and a cap of 64 new tokens with a stop at the call's closing tag. The cap matters because the slowest case in every run was a 96-token cap hit: 10.3 seconds on the 7763 for Llama 3.2 1B's `answer`. The estimate rests on two short cases per model, and real handler prompts with several tools will be longer, so the first C1 run should measure again before the case count is fixed.

## What was not verified

- **Newer architectures.** Whether llama.cpp v1.0.0 loads MiniCPM5, Gemma 4 or Granite 4 GGUFs was not tested. C1 must check each family.
- **Sample size.** Five models and two cases each is too few to say how often the structure drifts. One model drifted (Llama 3.2 1B, in three of the eight llama.cpp engine runs), and the other four held in all eight.
- **The runner population.** Three completed runner runs saw two CPUs, and a failed one a third. GitHub assigns CPUs by its own rules, so a runner with another CPU or size would shift the numbers.
- **The thread cause.** The 7763 was not rerun with node-llama-cpp's threads set, so the thread explanation is inferred.
- **ONNX download size.** ONNX downloads on the runner were not separated from GGUF downloads, because the cache held both. Only the GGUF download time is clean.
- **WebLLM's tokenizer.** The spike compared GGUF and Hugging Face tokenizers, not MLC's. S2 covers WebLLM.
- **Quantization versus WebLLM.** GGUF Q4_K_M and WebLLM's q4f16 and q4f32 builds differ, so nothing here predicts WebLLM's pass rate (D14 says the same).
- **Hugging Face under load.** Downloads were unauthenticated and sequential, from one runner at a time.
- **llama-server's own thread default.** The run logs did not record how many threads llama-server chose.
- **llama.cpp's `/completion` route.** The v1.0.0 server source labels the `/completion` route with the comment "legacy" and registers the same handler at `/completions` and `/v1/completions`. Pinning the tag protects C1 from a removal, and every tag update must recheck the route.

## The decision: pin llama-server, drive `/completion`, assert on structure

C1 should use llama-server pinned to build tag b12359 (the v1.0.0 commit `b1b770d`), downloaded as `llama-b12359-bin-ubuntu-x64.tar.gz` on CI and as the macOS arm64 tarball on the owner's Mac. The binary listens on loopback and takes the raw prompt that our handler renders at `/completion`, with `/tokenize` available when a test needs token counts. Its llama.cpp-specific completion schema also lists `grammar_lazy` and `grammar_triggers` (v1.0.0 `tools/server/server-schema.cpp`), which is the lazy-grammar shape the plan's `native` strategy needs. node-llama-cpp 3.22.4's typings expose GBNF and JSON-schema grammars but no lazy or trigger option, which is one more reason it lost.

C1 should follow six rules:

1. Pin the build tag and the tarball's SHA-256 in `test/real/models.json` beside the model hashes, verify the download, and update only to a tag at least a week old, as ADR 0002 sets for dependencies; build tags appear several times a day, so apply the rule by hand or by script.
2. Assert on parsed structure (tool name and arguments), never on exact text, and accept both Llama 3.2 shapes or treat that model's cases as records until the handler decides.
3. Record the engine build, the model revision and the runner CPU in every fixture, since the same tag gave different text on two CPUs.
4. Render prompts through our handlers and compare them as text, not token ids, with a fixed date for templates that print one.
5. Download pinned GGUF files with hash checks, and add a cache only if downloads prove slow or unreliable.
6. Budget about 100 cases per job on the slow CPU, cap generation at 64 tokens, and check each new family's GGUF loads before adding it.

With those rules, C1 gets a CPU tier that costs about 40 seconds of fixed time and then roughly 1.4 to 3.3 seconds per case, which fits a ten-minute job.
