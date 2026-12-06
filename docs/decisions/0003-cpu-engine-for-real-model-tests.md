# 0003. Run real-model tests on CPU through a pinned llama-server, and assert on parsed structure

- **Status:** Accepted (owner, 2026-12-06)
- Amended 2026-12-06: budget remeasured on the 4-vCPU runner public repositories get (run 47655616627).
- **Date:** 2026-12-06
- **Plan:** [build-the-bridge.md, D14](../plans/build-the-bridge.md#4-decisions)

## Context

Plan D14 requires that every pull request test our prompts and parsers against real open models, and a hosted CI runner cannot run WebLLM: headless Chrome's software GPU lost the device as soon as WebLLM 0.2.89 began generating. The CPU tier (C1) therefore needs an engine that runs the same model families without a GPU.

Todo S3 compared three engines on 6 December 2026, using identical raw prompts rendered from each model's chat template, greedy decoding, five models and two cases each, on a 4-vCPU container, on four runs of a GitHub-hosted 2-vCPU `ubuntu-latest` runner and, once the repository went public, on one run of the 4-vCPU runner that public repositories get ([report](../research/cpu-real-model-tests/README.md), [fact-check](../research/cpu-real-model-tests/fact-check-cpu-real-model-tests.md)):

- node-llama-cpp 3.22.4 (MIT) gave the same text as llama-server for every container case, but its npm install is 663 MB of binaries, and its default of four threads on a two-vCPU runner made it about ten times slower. With one thread per CPU it matched llama-server within a quarter of a second per case, and on the same EPYC 7763 it took 93 to 99 percent of llama-server's time on every case.
- llama-server from llama.cpp v1.0.0 (build tag b12359, commit `b1b770d`, MIT) installs as a 23.3 MB tarball, loaded a model in 0.3 to 1.4 seconds. A short case took a mean of 1.3 to 3.4 seconds across both passes of the three runs that used the prebuilt tarball (3.36 and 3.30 seconds, 1.33 and 1.36, and 3.08 and 2.97). On the 4-vCPU public runner it took a mean of 0.98 seconds in both passes.
- Transformers.js 4.3.2 (Apache-2.0) on ONNX q4 weights installs 473 MB, and it changed Qwen3 0.6B's behaviour from a tool call to a prose answer.

Greedy decoding repeated exactly on one machine (330 of 330 pairs), but the same tag gave different text on different CPUs. SmolLM2 360M worded its refusal one way on an AMD EPYC 7763 and another on an EPYC 9V45 and an EPYC 9V74, with the same prebuilt binary. Llama 3.2 1B's `answer` case gave three replies with one BOS: an invented second tool call with the argument names `a` and `b` on the 7763 (prebuilt), the same call with `x` and `y` on the container's Xeon (built from source), and, on the 9V74, one invented call to a tool named "2 + 2" in place of the weather call.

The first three runner runs and the container's first run gave LFM2.5 350M and Llama 3.2 1B a doubled BOS token, because llama-server and node-llama-cpp each add a BOS to a prompt whose chat template already wrote one. That changed those two models' text. Runs with one BOS show that the Transformers.js differences for those models were not quantization, and that Llama 3.2's change of JSON shape across CPUs appeared only with the doubled BOS.

## Decision

C1 runs real models through `llama-server` pinned to llama.cpp build tag b12359, driven over HTTP on loopback from the Vitest tier.

- **Binary.** CI downloads `llama-b12359-bin-ubuntu-x64.tar.gz` (23,311,084 bytes) and the owner's Mac uses `llama-b12359-bin-macos-arm64.tar.gz`. `test/real/models.json` records the build tag and each tarball's SHA-256, and the downloader refuses a mismatch. The Ubuntu tarball hashed to `0bc1f091e8916102b6d8f2cf944233a620e90a0f856c72d0ce41150c65c2e72e` on 6 December 2026, which C1 recomputes before it pins. A newer tag replaces b12359 only when it is at least a week old, and each update reruns the test tier.
- **API.** The test engine posts the prompt that our handler renders to `/completion` with `temperature` 0, `repeat_penalty` 1, `cache_prompt` false and a cap of 64 new tokens, and it uses `/tokenize` with `parse_special` for the ids it sends and for token counts. The v1.0.0 completion schema also accepts `grammar_lazy` and `grammar_triggers`, which the `native` strategy needs.
- **Models.** C1 downloads pinned GGUF Q4_K_M files from Hugging Face with SHA-256 checks at the start of each job. The five-model spike set took 7.6 to 12.2 seconds to download, which was faster than restoring a cache of 5.8 GB (60 to 107 seconds).
- **One BOS.** The engine sends the rendered prompt as the ids from `/tokenize` with `add_special` false, never as a string, because `/completion` adds a BOS to a string prompt and models such as LFM2.5 350M and Llama 3.2 1B already have one in their template. On every response it compares `timings.prompt_n` with the rendered prompt's token count and fails on a mismatch.
- **Assertions.** Tests assert on parsed structure (tool name and arguments), never on exact text, because the same tag gave different text on different CPUs. Llama 3.2 1B's `answer` case is too much for its size: its invented second call varied across CPUs. Cases like it record real replies as fixtures and do not gate a pull request until the handler decides what to accept.
- **Prompts.** Tests render prompts through our handlers, compare them as text and not as token ids, and fix the date for templates that print one (Llama 3.2's does).
- **Budget.** Plan about 300 cases per job on the 4-vCPU runner that public repositories get (mean 0.98 seconds per case, about 26 seconds of fixed cost, 580 cases fit in ten minutes), and about 100 on a 2-vCPU private-repository runner (mean 3.3 seconds per case, about 40 seconds of fixed cost). Check that llama.cpp loads each family's GGUF before adding it. The spike did not load MiniCPM5, Gemma 4 or Granite 4.
- **Fixtures.** Every recorded fixture carries the model revision, the llama.cpp build tag and the runner's CPU model.

Accepting this record lets C1 start. If C1's own first runs find that llama.cpp cannot load a family, that family's real-model cases run only in the WebGPU tier (C2).

## Consequences

- C1 owns a downloader for one binary and a set of model files, both hash-checked, instead of a lockfile entry. Updating llama.cpp is a deliberate change to `models.json`, reviewed like a dependency bump.
- The CPU tier stays small and cheap. It needs no install step beyond the package's own dependencies, no `onlyBuiltDependencies` entry and no CUDA or Vulkan binaries.
- The tier proves that prompts are understood and replies parse. It cannot show WebLLM's pass rates, because GGUF Q4_K_M and WebLLM's builds differ in quantization and kernels (D14).
- The v1.0.0 server source labels `/completion` "legacy" and also serves `/completions` and `/v1/completions`. A tag update must recheck the route.
- The budget rests on two short cases per model and one run on the 4-vCPU runner, whose CPU GitHub assigns. C1's first run records the CPU and measures real handler prompts, which are longer, before the case count is final.
- After C1 lands, `spikes/cpu-engine/` and its temporary workflow have no remaining use, and the owner can delete them.

## Alternatives considered

- **node-llama-cpp.** It produced the same text as llama-server and, with its threads set to the CPU count, the same speed. It lost on four counts. Its install is 663 MB under pnpm because every Linux variant of its binary package arrives: `linux-x64` 13 MB, `-vulkan` 52 MB, `-cuda` 211 MB, `-cuda-ext` 308 MB, `linux-arm64` 21 MB and `linux-armv7l` 976 KB, with no macOS or Windows package. It needs `onlyBuiltDependencies`. Its typings expose no lazy-grammar or trigger option, only GBNF and JSON-schema grammars. Its llama.cpp version is tied to its own releases (v1.0.0 for 3.22.4), so pinning a build means waiting for a node-llama-cpp release. Its default of four threads on a two-vCPU runner cost a factor of ten, and keeping that fixed would need a regression test.
- **Transformers.js in Node.** It is pure npm and Apache-2.0, but ONNX q4 weights are a different quantization from the Q4_K_M files that llama.cpp runs, and they changed Qwen3 0.6B from a tool call to a prose answer. Five registry families have no ONNX q4 file that it finds by default (Qwen3 4B, Qwen2.5 3B, Hermes 3, MiniCPM5 2B and Granite 4.0 micro, whose file sits at the repository root), and its first model load took up to 42.8 seconds on the runner.
- **Building llama-server from source in CI.** The build took 509 seconds on the runner, which is most of a ten-minute budget. The prebuilt tarball downloads in one second.
- **Caching the models.** Restoring the 5.8 GB cache took 60 to 107 seconds, longer than downloading the five GGUF files (7.6 to 12.2 seconds). C1 adds a cache only if Hugging Face downloads prove slow or unreliable, which the single afternoon of measurements could not test.
