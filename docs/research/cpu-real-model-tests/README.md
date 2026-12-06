# llama-server pinned to a llama.cpp build tag is the CPU engine for real-model tests, and C1 must assert on parsed structure

**Pinned `llama-server`, driven over HTTP on loopback, should run the real-model tests that C1 adds to every pull request, and those tests must check parsed tool calls rather than exact text.** As of December 2026, llama-server from llama.cpp build b12359 ran five open models at a mean of 0.98 seconds per short case on the 4-vCPU runner that GitHub gives public repositories. That is about three times faster than the 2-vCPU private-repository runner's EPYC 7763 (3.0 to 3.4 seconds) and 1.4 times faster than its 9V45 (1.3 to 1.4 seconds). A whole three-engine pass over five models took 113 seconds on the 4-vCPU runner. The greedy text itself did not stay put. SmolLM2 360M worded its refusal differently on different runner CPUs with the same prebuilt binary. Llama 3.2 1B's `answer` case gave a different reply on each of three machines, and on the 4-vCPU EPYC 9V74 the reply was one invented call to a tool named "2 + 2" instead of a `get_weather` call. Between two builds of the same llama.cpp release, Qwen3 0.6B's plain answer changed. C1 must also keep the server from adding a second BOS token: the first three runner runs did, and it changed the text of two models.

node-llama-cpp lost on cost and control, not on output. It matched llama-server's text on all ten container cases and, once its thread count was set, its speed, but it installs 663 MB of binaries, and its default of four threads on a two-vCPU runner made it about ten times slower. Transformers.js is the lightest npm install, yet its ONNX q4 weights changed Qwen3 0.6B's reply from a tool call to a prose answer, so it lost on output as well. Below are the measurements behind that choice, the model availability for each family the registry targets, a budget for a ten-minute job and the rules C1 should follow. The decision is drafted as [ADR 0003](../../decisions/0003-cpu-engine-for-real-model-tests.md), and every claim is logged in [the fact-check](fact-check-cpu-real-model-tests.md). The plan rule behind the work is D14 in [build-the-bridge.md](../../plans/build-the-bridge.md#4-decisions).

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

Two kinds of machine produced results. A local container with 4 vCPUs (Intel Xeon at 2.30 GHz), 17 GB of RAM and Node 22.23.5 ran everything once, with llama-server built from source ([results](../../../spikes/cpu-engine/results/container-4vcpu-2026-12-06.json)). It ran again after the BOS fix described below, and that file replaced the first one. GitHub-hosted `ubuntu-latest` runners ran it six more times through a temporary [workflow](../../../spikes/cpu-engine/runner-workflow.yml): one run failed at the download step and five completed. The failed run and runs 1 to 4 used the private repository's runner, image `ubuntu-26.04` version 20261129.15.1, with 2 vCPUs, 7 GB of RAM plus 2 GB of swap and 14 to 15 GB of free disk out of 72 GB. The repository then went public, and run 5 used the larger runner GitHub gives public repositories: the same image with 4 vCPUs, 15 GB of RAM plus 2 GB of swap and 87 GB free of 145 GB. The runner's CPU changed from run to run, which affected both speed and output. In the table, the first row is the failed run, and the next five rows are runs 1 to 5:

| Run | Runner CPU | llama-server | node-llama-cpp threads | Model cache | BOS | Outcome |
|---|---|---|---|---|---|---|
| [47593878501](https://github.com/laudebugs/webllm-bridge/actions/runs/47593878501) | AMD EPYC 9V74 | none: the v1.0.0 release has no Ubuntu binary | not reached | not reached | not reached | failed at the download step |
| [47594086389](https://github.com/laudebugs/webllm-bridge/actions/runs/47594086389) ([log extract](../../../spikes/cpu-engine/results/runner-47594086389.txt)) | AMD EPYC 7763 | built from source on the runner with `GGML_NATIVE=OFF`, 509 s | default | miss | doubled | passed |
| [47597665061](https://github.com/laudebugs/webllm-bridge/actions/runs/47597665061) ([log extract](../../../spikes/cpu-engine/results/runner-47597665061.txt)) | AMD EPYC 7763 | prebuilt b12359 | default: 4 | hit | doubled | passed |
| [47600412497](https://github.com/laudebugs/webllm-bridge/actions/runs/47600412497) ([log extract](../../../spikes/cpu-engine/results/runner-47600412497.txt)) | AMD EPYC 9V45 | prebuilt b12359 | one per CPU: 2 | hit | doubled | passed |
| [47603044539](https://github.com/laudebugs/webllm-bridge/actions/runs/47603044539) ([log extract](../../../spikes/cpu-engine/results/runner-47603044539.txt)) | AMD EPYC 7763 | prebuilt b12359 | one per CPU: 2 | miss: the key hashes `models.mjs`, which the fix changed | one | passed |
| [47655616627](https://github.com/laudebugs/webllm-bridge/actions/runs/47655616627) ([log extract](../../../spikes/cpu-engine/results/runner-47655616627.txt)) | AMD EPYC 9V74, 4 vCPUs, public repository | prebuilt b12359 | one per CPU: 4 | miss: runs 1 to 4 saved their cache on the sibling branch `spike/s3-cpu-engine`, and a run cannot restore a cache from a sibling branch (the log records only the miss) | one | passed |

## The first three runner runs doubled the BOS token, which changed LFM2.5's and Llama 3.2's text

Both llama.cpp engines ran a second BOS token on LFM2.5 350M and Llama 3.2 1B in runs 1 to 3 and in the container's first run, so the text those two models produced there differs from what a correct caller gets. The two models' chat templates already write the BOS token at the start of the prompt. llama-server's `/completion` route tokenizes a string prompt with `add_special` on (`tools/server/server-context.cpp`, lines 2645 and 5387 at commit `b1b770d`), and node-llama-cpp's `generateCompletion` prepends BOS whenever `model.tokens.shouldPrependBosToken` is set (`resolveBeginningTokenToPrepend`, used by `LlamaCompletion`). Transformers.js tokenizes with `add_special_tokens: false`, so it ran one BOS. Qwen3, Qwen3.5 and SmolLM2 do not prepend BOS, so they were unaffected.

The fix, commit `1cadd37`, sends llama-server the ids from `/tokenize` (`add_special` false) as the `/completion` prompt and drops the template's BOS before node-llama-cpp's `generateCompletion` adds it back. Every run now records `promptEvaluated`, the number of prompt tokens the engine ran. It equals the rendered prompt's token count for all three engines in all ten container cases, and the `prompt N` field of run 4's log matches the rendered length in every case. For llama-server the count is measured (`timings.prompt_n`). For node-llama-cpp in the container rerun and run 4, it was computed from the input length, so it could not have shown a doubled BOS. A later check (commit `92f84b7`) reads node-llama-cpp's token meter instead. The meter gives the same counts for LFM2.5 and Qwen3 0.6B, and it shows LFM2.5's context starting with one BOS when the template's BOS is dropped and with two when it is not.

The container rerun and run 4 use the fix. Runs 1 to 3 do not, and stay as records: their text for LFM2.5 and Llama 3.2 is affected, and their timings still hold, since one extra prompt token costs next to nothing.

With one BOS, LFM2.5's `answer` case says "The number is 4." on all three engines, where both llama.cpp engines said "2" with two. Llama 3.2's `answer` case with one BOS is a `get_weather` call for New York followed by an invented `add` call, where two BOS made it dump the tool definition (`{"type": "function", "function": {...`). The `call` cases did not change on the container. The correction changes how the report reads the Transformers.js differences and the CPU differences below, and the timing tables note the one place where the text changes a time.

## Greedy decoding repeated exactly on every machine, and all three tokenizers agreed

Within one machine and one binary, greedy decoding never varied. All 30 engine, model and case combinations in the container gave the same text on both runs, and so did all 60 in each of the five completed runner runs, 330 pairs in all with no difference. The edge case "two greedy runs differ" therefore did not occur within a machine. It did occur across machines, which the next section covers.

The three tokenizers also agreed. For every model and case in the container run, the prompt's token ids were identical from node-llama-cpp (`model.tokenize(text, true)`), llama-server (`/tokenize` with `parse_special`) and Transformers.js (the tokenizer in each model's onnx-community repo, adding no special tokens). The prompts hold 169 and 174 tokens for Qwen3 0.6B, 288 and 293 for Qwen3.5 0.8B, 39 and 45 for SmolLM2 360M, 95 and 101 for LFM2.5 350M, and 192 and 197 for Llama 3.2 1B. On the runner, the logs record only the token counts, and the three engines agreed on those. Run 5's counts equalled the container's for all 30 engine-and-case entries.

That result does not cover the third edge case, a GGUF tokenizer that differs from the model's WebLLM build. The spike compared GGUF tokenizers with Hugging Face's, not with MLC's. C1 should therefore compare rendered prompts as text and never as token ids, and S2 measures what WebLLM's raw-prompt path does with special tokens.

Two details of the rendered prompts matter to C1. SmolLM2 360M's template has no slot for tools, so its prompt shrinks to 39 tokens with no tool definition, and the model declines the weather request in every run. Llama 3.2's template writes the render date into the prompt ("Today Date: 06 Dec 2026"), taken from `strftime_now` when the caller passes no date, so the prompt changes from day to day unless the render fixes the date.

## Text differs across engines and across CPUs, but tool-call structure mostly survives

Across engines, the two llama.cpp engines produced identical text for all ten container cases, and Transformers.js matched llama-server on only 4 of the 10. One of the six differences changes behaviour: Qwen3 0.6B answered the weather case in prose ("The weather in Paris right now is sunny with a light breeze.") where both llama.cpp engines emitted `<tool_call>{"name": "get_weather", "arguments": {"city": "Paris"}}</tool_call>`. The other five differ in length or wording. Qwen3 0.6B's `answer` was "2 + 2 = 4" against "4", Qwen3.5 0.8B added a trailing newline in both cases, and SmolLM2 360M worded its `call` refusal differently. In Llama 3.2 1B's `answer` case, Transformers.js stopped after the first call, `{"name": "get_weather", "parameters": {"city": "New York"}}`, while both llama.cpp engines went on to an invented `; {"name": "add", "parameters": {"x": 2, "y": 2}}`. All three engines agreed on both LFM2.5 350M cases (`[get_weather(city="Paris")]` and "The number is 4.") and on Llama 3.2's `call` case. 

ONNX q4 weights and GGUF Q4_K_M are different quantizations run by different kernels, which is the likely cause of the Qwen3 0.6B and Qwen3.5 0.8B differences, but the spike did not test that. The LFM2.5 and Llama 3.2 differences seen before the fix came from the doubled BOS, not from quantization.

Across machines, the same prompt on the same engine gave different text on different CPUs and builds. Each cell below is llama-server's output. Runs 1 to 3 ran the doubled BOS, which matters only for the Llama 3.2 rows, and the container, run 4 and run 5 ran one BOS.

| Case | Container (built from source, native) | Run 1 (7763, built from source, no native) | Run 2 (7763, prebuilt b12359) | Run 3 (9V45, prebuilt b12359) | Run 4 (7763, prebuilt b12359) | Run 5 (9V74, 4 vCPUs, prebuilt b12359) |
|---|---|---|---|---|---|---|
| Qwen3 0.6B, `answer` | `4` | `2 + 2 = 4` | `4` | `4` | `4` | `4` |
| SmolLM2 360M, `call` | "…real-time access to current weather data…" | "…real-time capabilities to provide current weather updates…" | "…real-time access to current weather data…" | "…real-time capabilities to provide current weather updates…" | "…real-time access to current weather data…" | "…real-time capabilities to provide current weather updates…" |
| Llama 3.2 1B, `call` | `{"name": "get_weather", "parameters": {"city": "Paris"}}` | same as container (doubled BOS) | `{"type": "function", "function": "get_weather", "parameters": {"city": "Paris"}}` (doubled BOS) | same as container (doubled BOS) | same as container | same as container |
| Llama 3.2 1B, `answer` | New York call, then `{"name": "add", "parameters": {"x": 2, "y": 2}}` | tool definition dump (doubled BOS) | tool definition dump (doubled BOS) | tool definition dump (doubled BOS) | New York call, then `{"name": "add", "parameters": {"a": 2, "b": 2}}` | one invented call, `{"name": "2 + 2", "parameters": {"type": "number", "properties": {"n": "2", "d": "2"}}}` |

The same tag and model therefore produced different text on different CPUs, in ways that do not depend on the doubled BOS. SmolLM2 360M, which does not use BOS, worded its refusal one way on the 7763 (runs 2 and 4) and in the container, and another way on the 9V45 (run 3) and the 9V74 (run 5). Runs 2 to 5 used the same prebuilt binary, and the container's was built from source. The 9V45 and the 9V74 report AVX-512 and the 7763 reports AVX2 without it. The container's Xeon also reports AVX-512 (through node-llama-cpp's system information) but gave the first wording, so the instruction set alone does not explain the split. The spike did not test the cause.

Llama 3.2 1B's `answer` case gave three different replies with one BOS. The container's Xeon made a New York call and then an invented `add` call with arguments `x` and `y`, the 7763 the same two calls with `a` and `b`, and the 9V74 one invented call to a tool named "2 + 2" whose `parameters` object looks like a schema. Across the container and run 4, 28 of the 30 engine-and-case outputs matched in their first 120 characters, and the two that differed were those Llama 3.2 `answer` outputs on node-llama-cpp and llama-server. Across the container and run 5, 26 of 30 matched. The four that differed were SmolLM2's `call` and Llama 3.2's `answer`, each on both llama.cpp engines. Transformers.js matched the container on all ten cases in both runs.

The `"type": "function"` shape that run 2 gave on the 7763 came from the doubled BOS, not from the CPU. Run 4 used the same CPU and binary with one BOS and gave the `"name"` shape, and run 5's `call` case gave the `"name"` shape on the 9V74 too. The 9V45 has not run with one BOS, so whether Llama 3.2 differs on that CPU is unknown.

Tool-call structure held in every llama.cpp run for four of the five models. Qwen3 0.6B emitted a `<tool_call>` block with JSON, Qwen3.5 0.8B a `<tool_call><function=get_weather><parameter=city>` block, LFM2.5 350M the Python-style `[get_weather(city="Paris")]`, and SmolLM2 360M declined. Llama 3.2 1B replies with bare JSON, and with one BOS its `call` case gave the `"name"` shape in the container, in run 4 and in run 5. Its `answer` case is the weak one. It never answers the arithmetic question. With one BOS it makes a New York call and then invents an `add` call whose argument names vary by CPU, or, on the 9V74, makes one invented call to a tool named "2 + 2", so the structure changes as well as the names. With two BOS it dumped the tool definition. Two lessons follow for C1. Assertions must check the parsed name and arguments, never the string. And a case on a model this small cannot gate a pull request on its own, since the model, not the code, can change what it emits between runners; its first job is to record what real replies look like.

The edge case "two greedy runs differ" is thus answered: they match on one machine and differ across machines, so C1 asserts on parsed structure, and the fixtures it records carry the engine build and the runner's CPU.

## llama-server matches node-llama-cpp's speed only when node-llama-cpp's threads are set

On the EPYC 7763, node-llama-cpp's default thread setting made it between 2 and 48 times slower than llama-server per case, and about 10 times slower on average. The spike's code no longer uses that default. Per case, measured on the second run of each case in run 2, the mean was 34 seconds for node-llama-cpp against 3.3 seconds for llama-server, with the slowest node-llama-cpp case taking 94.9 seconds (Llama 3.2 1B's `answer`, capped at 96 tokens). The run log records `cpuMathCores` 1 and `maxThreads` 4 on a 2-vCPU machine. node-llama-cpp's typings say that without a GPU the limit defaults to the larger of the CPU's math cores and 4, and that a context's threads default to that limit, so the engine ran four threads on two CPUs.

Run 3 set both the Llama instance's `maxThreads` and the context's `threads` to the CPU count, and node-llama-cpp then matched llama-server within a quarter of a second on every case. Run 3 also moved to a faster CPU, so run 4 reran the 7763 with the threads set. Its node-llama-cpp mean was 2.79 seconds per case against llama-server's 2.97, and its time was 93 to 99 percent of llama-server's on every one of the ten cases. The thread setting therefore explains the slowdown. Run 5 set four threads on its four CPUs, and node-llama-cpp's mean was 0.96 seconds against llama-server's 0.98, between 92 and 104 percent of its time on every case.

The table gives each engine's seconds for the `call` and `answer` cases, second run, rounded to a tenth. LFM2.5's and Llama 3.2's `answer` times in the run 2 and run 3 columns come from doubled-BOS text. Llama 3.2's `answer` ran to the 96-token cap in those runs and stopped at 41 tokens in run 4, so compare those cells across engines and not across runs.

| Model | llama-server, 7763 (run 2) | node-llama-cpp default, 7763 (run 2) | llama-server, 9V45 (run 3) | node-llama-cpp threads set, 9V45 (run 3) | llama-server, 7763 (run 4) | node-llama-cpp threads set, 7763 (run 4) |
|---|---|---|---|---|---|---|
| LFM2.5 350M | 0.9 and 0.7 | 12.2 and 2.4 | 0.4 and 0.3 | 0.4 and 0.2 | 0.9 and 0.8 | 0.8 and 0.7 |
| SmolLM2 360M | 1.6 and 0.8 | 78.7 and 14.8 | 0.8 and 0.4 | 0.9 and 0.4 | 1.7 and 0.8 | 1.6 and 0.8 |
| Qwen3 0.6B | 2.5 and 1.9 | 36.0 and 5.1 | 1.0 and 0.7 | 1.0 and 0.6 | 2.5 and 1.9 | 2.4 and 1.9 |
| Qwen3.5 0.8B | 4.9 and 3.9 | 62.9 and 7.8 | 2.1 and 1.5 | 2.1 and 1.3 | 5.1 and 4.1 | 4.8 and 3.8 |
| Llama 3.2 1B | 5.6 and 10.3 | 26.0 and 94.9 | 2.0 and 4.4 | 1.8 and 4.5 | 5.1 and 6.9 | 4.8 and 6.4 |

Run 5 had four CPUs and the 9V74, and its seconds per case, in the same form, were these:

| Model | llama-server | node-llama-cpp, threads set | Transformers.js |
|---|---|---|---|
| LFM2.5 350M | 0.3 and 0.3 | 0.3 and 0.2 | 0.6 and 0.5 |
| SmolLM2 360M | 0.7 and 0.3 | 0.6 and 0.3 | 2.4 and 0.4 |
| Qwen3 0.6B | 0.9 and 0.6 | 0.9 and 0.6 | 2.6 and 2.1 |
| Qwen3.5 0.8B | 1.7 and 1.2 | 1.7 and 1.2 | 4.1 and 2.3 |
| Llama 3.2 1B | 1.6 and 2.2 | 1.7 and 2.2 | 3.5 and 3.6 |

The runner's CPU also changed llama-server's own speed. Over the ten cases, its mean was 3.3 seconds on the 7763 in run 2 and 3.0 in run 4, and 1.4 seconds on the 9V45, where llama.cpp reported AVX-512 on the 9V45 and AVX2 without AVX-512 on the 7763. On the public repository's 4-vCPU runner, run 5 gave llama-server a mean of 0.98 seconds in both passes, about three times faster than run 4 on the 7763 (2.97) and 1.4 times faster than the 9V45 (1.35), with every case between 0.25 and 2.19 seconds. A whole second pass (three engines, five models, 20 generations per engine) took 897 to 908 seconds on the 7763 in runs 1 and 2, mostly in node-llama-cpp's default threads, 276 seconds in run 4 with the threads set, 128 seconds on the 9V45 and 113 seconds in run 5. The budget below therefore has one figure for each runner size. GitHub still assigns the CPU, and only one run drew the 4-vCPU runner.

Prompt processing dominates short cases. In run 2, Qwen3.5 0.8B's `answer` case processed 293 prompt tokens and generated 2, in 3.9 seconds, while its `call` case processed 288 and generated 26 in 4.9 seconds. Those two points imply about 75 prompt tokens per second and about 22 generated tokens per second on the 7763, and run 4's times for the same two cases (4.1 and 5.1 seconds) imply about 74 and 22. Run 5's times for them (1.2 and 1.7 seconds) imply about 248 and 45 on the 9V74. They are derived from two cases and are not a separate measurement, but they warn that a 1,000-token prompt with several tools could cost over ten seconds on the 7763 and about four on the 9V74.

Transformers.js was slower than llama-server on the 7763 (mean 5.0 seconds per case in run 2 and 4.9 in run 4, against llama-server's 3.3 and 3.0, with cases from 1.0 to 10.2 seconds), about 1.3 times llama-server's mean on the 9V45 (1.8 against 1.4 seconds) and 2.3 times it on the 9V74 (2.21 against 0.98 seconds, with cases from 0.43 to 4.11). Its loads from disk took 0.6 to 17.6 seconds in runs 2 and 4 (run 4's Llama 3.2 1B was the slowest) and 0.4 to 3.9 seconds in run 5, and the first load after a cache restore took 28.7 seconds (run 2) and 42.8 seconds (run 3) for Llama 3.2 1B, against 8.7 seconds for the first load in run 5, which included the download. llama-server loads took 0.3 to 1.4 seconds on every machine.

## llama-server installs as one 23 MB tarball, and downloading the models beat restoring a cache

Installed alone with pnpm 10.34.9 on Linux x64, node-llama-cpp takes 663 MB of `node_modules`, because pnpm installs every Linux variant of its binary package: CUDA 211 MB, CUDA-ext 308 MB, Vulkan 52 MB, the plain x64 build 13 MB, arm64 21 MB and armv7l 976 KB. No macOS or Windows package arrives. Transformers.js alone takes 473 MB, of which onnxruntime-node is 288 MB. Both together are 1.4 GB. The four 2-vCPU runner installs took 22 to 26 seconds, and run 5's took 14. The spike lists node-llama-cpp, onnxruntime-node and protobufjs in `onlyBuiltDependencies`, because their postinstall scripts set up the binaries, and onnxruntime-node's postinstall downloads a GPU runtime from `api.nuget.org`, so the install needs that host reachable.

llama-server needs none of that. The b12359 Ubuntu tarball is 23,311,084 bytes (23.3 MB) and downloaded in 1 second on the runner, and it unpacks to 57 MB. Its `--version` prints `1.0.0-dev (build 12359, commit b1b770d90)`, which ties the binary to the v1.0.0 source. A macOS arm64 tarball exists for the same tag at 16.9 MB, which the owner's Mac needs. The cost is that the binary sits outside the lockfile. The v1.0.0 release itself carries no Ubuntu binary (the failed run found none, and its `nightly-tag.txt` names b12359), so C1 must pin the build tag and the tarball's SHA-256. Run 1 shows the alternative: building from source took 509 seconds on the runner. For the Ubuntu tarball, the SHA-256 computed on 6 December 2026 was `0bc1f091e8916102b6d8f2cf944233a620e90a0f856c72d0ce41150c65c2e72e`.

The models are the larger download. The five GGUF files total 2.2 GB, and run 1 fetched them from Hugging Face in 12.2 seconds (1.3 to 3.8 seconds each), checking each against its SHA-256. Run 5 fetched them in 7.6 seconds (0.8 to 3.2 seconds each) on the 4-vCPU runner. A cache of the GGUF and ONNX models together held 5.8 GB on disk, which compressed to 4.7 GB for upload, and it took 61 seconds to save after run 1. Restoring it took 60 seconds in run 2 and 107 seconds in run 3. Run 4 missed the cache because its key hashes `models.mjs`, and the BOS fix changed that file. Its first pass, with the downloads, took 290 seconds against 276 for its second, and run 5's took 132 seconds against 113 (its cache missed too, because runs 1 to 4 saved theirs on the sibling branch `spike/s3-cpu-engine`). The GGUF files alone were not cached separately, so a restore of only 2.2 GB is an estimate: at the observed rates it would take 23 to 41 seconds against about 12 for the download. C1 should therefore download pinned GGUF files with hash checks and keep a cache only if Hugging Face proves unreliable. The measurement was unauthenticated and ran in one afternoon, so it says nothing about Hugging Face rate limits under many parallel pull requests.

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

The first edge case, a family with no GGUF or ONNX build, has no instance: all twenty rows have a GGUF. Five have no ONNX q4 that Transformers.js finds by default (Qwen3 4B, Qwen2.5 3B, Hermes 3, MiniCPM5 2B and Granite 4.0 micro, whose file sits at the repository root instead of in `onnx/`). Those gaps count against Transformers.js, not llama.cpp. A family would reach C2 alone only if llama.cpp cannot load its GGUF, and the spike loaded only the five models above. The spike did not load MiniCPM5, Gemma 4 or Granite 4, so C1 must check each one. Meta's and Google's own repositories are gated, so the table names ungated mirrors; the plan already records that CI downloads mirrors and notes the original repository.

## Plan about 170 cases per job on the public runner, though 580 fit in the best case

C1 will run on the 4-vCPU runner that public repositories get, and on the one draw measured, an EPYC 9V74, about 580 cases fit in a ten-minute job. The method is the same on every runner: subtract the job's fixed cost from 600 seconds, then divide by llama-server's mean seconds per case. Run 5 measured the fixed cost at about 26 seconds: roughly 3 seconds for checkout and Node setup, 14 seconds for installing the package (the spike installed both engines, so the package's own install is an estimate), 1 second for the llama-server tarball and about 8 seconds for the five GGUF downloads (7.6 measured). Loading five models adds about 4 seconds (3.6 measured), which leaves 570 seconds (600 − 26 − 4). At llama-server's mean of 0.98 seconds per case, 570 / 0.98 = 582, or about 580 cases.

The same method gives a much smaller budget on the 2-vCPU private-repository runner. Its fixed cost was about 40 seconds: roughly 3 seconds for checkout and Node setup, 22 to 26 seconds for the install, 1 second for the tarball and about 12 seconds for the downloads. Loading five models added about 5 seconds, which left about 555 seconds. At the 7763's mean of 3.3 seconds per case (3.0 in run 4), 555 seconds holds about 170 cases, and at the 9V45's 1.35 seconds it holds about 410.

C1 should plan for about 170 cases per job on the public runner, or roughly 34 cases for each of five models. That is the count that fits in ten minutes (570 seconds of working time) at the slowest llama-server mean the spike measured on any runner: 3.3 seconds per case, on the 7763 in run 2 (570 / 3.3 ≈ 172). Run 4 on the same CPU measured 3.0 seconds. Both ran on 2 vCPUs. Nothing measured a 4-vCPU runner on a 7763, and it should be faster than either figure, so 170 is a floor and not a forecast.

On the 9V74 that floor is conservative: 170 cases at 0.98 seconds take about 167 seconds, which is the measured best case, and about 580 cases would fit. C1 should therefore enforce a per-job time cap, so that a slow CPU draw fails with a clear message instead of timing out the job, and it may raise the count once it has measured more runner draws. Its first run should also record the CPU and the time. A repository that goes private again should plan for about 100 cases.

C1 should also cap generation at 64 new tokens, with a stop at the call's closing tag. The cap matters because in runs 1 to 3 the slowest llama-server case was a 96-token cap hit: 10.3 seconds on the 7763 in run 2, Llama 3.2 1B's `answer` with the doubled BOS. With one BOS, the slowest llama-server case in run 4 was the same case at 6.9 seconds and 41 tokens, and in run 5 it was that case at 2.2 seconds and 36 tokens. No second-run llama-server generation in run 5 went past 39 tokens. The estimate rests on two short cases per model, and real handler prompts with several tools will be longer, so the first C1 run should measure again before the case count is fixed.

## What was not verified

- **Newer architectures.** Whether llama.cpp v1.0.0 loads MiniCPM5, Gemma 4 or Granite 4 GGUFs was not tested. C1 must check each family.
- **Sample size.** Five models and two cases each is too few to say how often the structure drifts. With one BOS, all five models held their `call` shape in all six llama.cpp engine runs (the container, run 4 and run 5, two engines each), and only Llama 3.2 1B's `answer` case varied, in its argument names and, in run 5, in its structure.
- **Runs 1 to 3.** They ran the doubled BOS, so their LFM2.5 and Llama 3.2 text is affected. Nothing reran them with one BOS, and the 9V45 has no single-BOS run. Run 5 used one BOS on a CPU that no completed run had used.
- **The runner population.** Five completed runner runs saw three CPUs: the 7763 in runs 1, 2 and 4, the 9V45 in run 3 and the 9V74 in run 5. The failed run drew the 9V74 too, at 2 vCPUs. GitHub assigns CPUs by its own rules, only one run used the 4-vCPU public runner, and nothing shows which CPU its next run will get, so another CPU or size would shift the numbers.
- **ONNX download size.** ONNX downloads on the runner were not separated from GGUF downloads, because the cache held both. Only the GGUF download time is clean.
- **WebLLM's tokenizer.** The spike compared GGUF and Hugging Face tokenizers, not MLC's. S2 covers WebLLM.
- **Quantization versus WebLLM.** GGUF Q4_K_M and WebLLM's q4f16 and q4f32 builds differ, so nothing here predicts WebLLM's pass rate (D14 says the same).
- **Hugging Face under load.** Downloads were unauthenticated and sequential, from one runner at a time.
- **llama-server's own thread default.** The run logs did not record how many threads llama-server chose.
- **llama.cpp's `/completion` route.** The v1.0.0 server source labels the `/completion` route with the comment "legacy" and registers the same handler at `/completions` and `/v1/completions`. Pinning the tag protects C1 from a removal, and every tag update must recheck the route.

## The decision: pin llama-server, drive `/completion`, assert on structure

C1 should use llama-server pinned to build tag b12359 (the v1.0.0 commit `b1b770d`), downloaded as `llama-b12359-bin-ubuntu-x64.tar.gz` on CI and as the macOS arm64 tarball on the owner's Mac. The binary listens on loopback and takes the prompt that our handler renders at `/completion`, sent as the token ids from `/tokenize` so that the server adds no second BOS. Its llama.cpp-specific completion schema also lists `grammar_lazy` and `grammar_triggers` (v1.0.0 `tools/server/server-schema.cpp`), which is the lazy-grammar shape the plan's `native` strategy needs. node-llama-cpp 3.22.4's typings expose GBNF and JSON-schema grammars but no lazy or trigger option, which is one more reason it lost.

C1 should follow seven rules:

1. Pin the build tag and the tarball's SHA-256 in `test/real/models.json` beside the model hashes, verify the download, and update only to a tag at least a week old, as ADR 0002 sets for dependencies; build tags appear several times a day, so apply the rule by hand or by script.
2. Assert on parsed structure (tool name and arguments), never on exact text, and treat Llama 3.2 1B's `answer` case as a record, because its reply varied across machines in argument names on two and in structure on a third.
3. Record the engine build, the model revision and the runner CPU in every fixture, since the same tag gave different text on three machines.
4. Render prompts through our handlers and compare them as text, not token ids, with a fixed date for templates that print one.
5. Send llama-server the rendered prompt as the ids from `/tokenize` (`add_special` false). A string prompt gets a second BOS from models whose template already writes one. Check each response's `timings.prompt_n` against the rendered prompt's token count.
6. Download pinned GGUF files with hash checks, and add a cache only if downloads prove slow or unreliable.
7. Budget about 170 cases per job on the 4-vCPU public runner (about 100 on a 2-vCPU private-repository runner), enforce a per-job time cap so a slow CPU draw fails clearly, cap generation at 64 tokens, and check each new family's GGUF loads before adding it.

With those rules, C1 gets a CPU tier that costs about 26 seconds of fixed time on the public runner and then about one second per case, which fits a ten-minute job at 170 cases even at the slowest speed measured. On a 2-vCPU private-repository runner it costs about 40 seconds and then 1.4 to 3.3 seconds per case, which fits at 100 cases.
