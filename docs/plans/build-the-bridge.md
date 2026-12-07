# Build a bridge that gives every WebLLM model OpenAI tool calling in its own format

- **Status:** Draft
- **Date:** 2026-12-05. The owner asked for a critique the same day, and the revision made three changes: the format-by-choice experiment moves first, 0.1 narrows, and five gaps get decisions D12–D13 or todo scope.
- **Baseline:** `main` at `1c14365`, inspected 2026-12-05
- **Revised:** 2026-12-06. §5's critical path now includes S2 → B3, which B4 and B5a depend on; the earlier path left it out.
- **Revised:** 2026-12-07. D5 and §5 record M0's outcome: the native strategy keeps its lazy trigger, and B6 and B7 stay in 0.2.
- **Asked for by:** the owner, 2026-12-05: "develop a plan to build out this model bridge so that other open models can be used with webllm"; 2026-12-06: "we will make sure our implementations are backed by tests against real-world models. We're targeting open source models"
- **Builds on:** [research/open-model-tool-calling](../research/open-model-tool-calling/README.md) and its [fact-check log](../research/open-model-tool-calling/fact-check-open-model-tool-calling.md)
- **Todos:** [S1](../todos/done/S1-stack-and-package-skeleton.md), [S3](../todos/done/S3-spike-cpu-real-model-tests.md), [C1](../todos/done/C1-cpu-real-model-tier.md), [C2](../todos/ready/C2-gpu-runner-webllm-tier.md), [M0](../todos/done/M0-format-choice-experiment.md), [S2](../todos/done/S2-spike-raw-prompt-tokens.md), [B1](../todos/done/B1-core-types-and-fake-engine.md), [B2](../todos/done/B2-handler-contract-and-stream-parser.md), [B3](../todos/ready/B3-template-oracle-tests.md), [B4](../todos/ready/B4-envelope-strategy.md), [B5a](../todos/ready/B5a-hermes-json-render-parse.md), [B5b](../todos/ready/B5b-hermes-json-constraints.md), [B8a](../todos/ready/B8a-request-planner.md), [B8b](../todos/ready/B8b-argument-validation-and-context.md), [B9](../todos/done/B9-webllm-engine-adapter.md), [B10a](../todos/ready/B10a-fetch-route.md), [B10b](../todos/ready/B10b-fetch-streaming.md), [B12](../todos/ready/B12-model-registry.md), [M1](../todos/ready/M1-parser-recovery-study.md), [M2](../todos/ready/M2-measurement-harness.md), [M3a](../todos/ready/M3a-qwen3-reproduction.md), [M3b](../todos/ready/M3b-first-model-table.md), [R1](../todos/ready/R1-first-alpha-release.md), [B6](../todos/ready/B6-qwen-xml-handler.md), [B7](../todos/ready/B7-mistral-and-pythonic-handlers.md), [B11](../todos/ready/B11-ai-sdk-provider.md)

## 1. Goal

A developer who loads an open model in WebLLM gets OpenAI-compatible tool calls from it with no server and no key, through an in-process `fetch` that any OpenAI client, the Vercel AI SDK included, accepts. As of December 2026, WebLLM 0.2.89 accepts `tools` only for five Hermes 7–8B builds and throws for every other model. The library therefore never passes `tools` to WebLLM. It writes each model family's own tool prompt, constrains the reply where that helps, and parses the reply back into `tool_calls`.

The research found that the formats are tractable and the models are the hard part. Only Qwen3 1.7B and 4B have passed an 80% bar so far, and they passed on a generic JSON envelope, not on their native format. We therefore judge the library on two counts. First, every supported family must render and parse exactly as its official chat template says, and tests against real models prove it (D14). Second, a published table gives each model's measured pass rate, with its date and setup.

Version 0.1 is deliberately narrow: the JSON envelope, the hermes-json handler and `createFetch()`. It is done when the library reproduces buildanagent's Qwen3 results on buildanagent's own suite and on ours, and the table lists at least six models measured the same way. Version 0.2 adds the handlers and the AI SDK provider that the measurements justify.

## 2. What the system does today

On 2026-12-05 this repository holds only the scaffold and the research. The closest working code is in buildanagent. This plan copies it under the MIT option of its "Apache-2.0 OR MIT" licence ([report §Reusable code](../research/open-model-tool-calling/README.md#buildanagents-code-and-data-are-the-head-start-under-their-own-licences)):

| buildanagent file | What it gives us | What must change |
|---|---|---|
| `apps/manual/src/playground/local-model/fetch-shim.ts` | An in-process `/chat/completions` that any OpenAI client accepts as its `fetch` | It fakes streaming: every chunk goes out after the whole reply is parsed |
| `.../manual-bridge.ts` | The JSON-envelope bridge, the only one with a passing record | Its `<tool_response>` wrapper and `enable_thinking` default assume Qwen3 |
| `.../reasoning.ts` | Splits a leading `<think>` block | Qwen's syntax only |
| `.../engine-service.ts`, `engine-worker.ts`, `protocol.ts`, `client.ts` | A worker engine with a one-at-a-time queue and abort | Caps output at 1,024 tokens; tied to the playground's frame |
| `apps/manual/spikes/tool-calling/native-bridge.ts` | Per-family writers, parsers and `structural_tag` trees for Qwen3, Qwen3.5, MiniCPM5 and SmolLM3 | A hard-coded four-model table |
| `.../webllm-conversation.ts`, `native-cases.ts`, `test/native-formats.test.ts` | A port of WebLLM's prompt path and 80 tests that compare our prompt with each official template rendered by `@huggingface/jinja` | Tied to the spike's model list |
| `docs/research/book/tool-calling-spike-run/` | 1,439 recorded runs as JSONL, with each raw model output | Usable as parser fixtures as they are |

The measurement harness in buildanagent drives 19 example programs of its own SDK, so its shape is reusable and its files are not.

## 3. What others do

Every mature server keeps a registry of small per-family handlers. llama.cpp picks a handler by matching substrings of the template and falls back to a generic JSON handler. vLLM names about 35 parsers and lets users add their own. Ollama gives every parser one streaming interface that holds back a partial opener such as `<tool_call` until it knows what follows. vLLM and SGLang force a call with a grammar only for `tool_choice: "required"` or a named tool. They leave `auto` unconstrained or lazily constrained ([report §Prior art](../research/open-model-tool-calling/README.md#llamacpp-vllm-and-ollama-already-solved-the-per-family-registry)). In JavaScript, `@browser-ai/web-llm` 3.0.4 prompts every model for one fenced JSON block, one call at a time, and ignores `toolChoice` except `auto`; LangChain's `ChatWebLLM` has no tools at all.

Two 2026 papers, read in full during the fact-check, report that hard output constraints raise format validity and lower answer accuracy on models under 4B. Their advice, "reason free, constrain late", matches xgrammar's `triggered_tags`, which WebLLM 0.2.89 exposes through `response_format: { type: "structural_tag" }`.

## 4. Decisions

Each decision is proposed until the owner accepts it. D2, D5 and D9 also get ADRs, because they are hard to reverse.

**D0. The bridge targets open-weight models, community licences included.** The owner chose "Any open-weight model" on 2026-12-06. Apache-2.0 and MIT families (Qwen, SmolLM, MiniCPM, Ministral, Granite, Gemma 4, Phi-4-mini) and community-licensed ones (Llama 3.2, Hermes 3, Gemma 3, LFM) are all in scope. Every registry entry and every row of the results table states the model's licence and links its terms, because the community licences restrict use.

**D1. The library promises correct plumbing, and publishes measured reliability per model.** The README never claims that an unmeasured model works, and the code agrees: `resolveModel()` refuses a registry entry with no measurement unless the caller passes `allowUnmeasured: true`. The pass table lives in `docs/reference/model-results.md`, generated from committed result files, and each row names the WebLLM version, browser, machine, suite version and date.

**D2. The bridge never passes `tools` to WebLLM.** It builds the prompt itself and calls WebLLM with `response_format` set, or with a raw prompt once S2 shows that path works. Reason: the `tools` path rejects every model but five Hermes builds, forbids a custom system message, and forces a JSON array even on Hermes.

**D3. The bridge renders each official chat template itself and sends it through the raw-prompt path.** S2 settled this on 2026-12-06 ([report](../research/raw-prompt-path/README.md)). In WebLLM 0.2.89, `engine.completions.create({ prompt })` tokenized the official template exactly as each official tokenizer does, on all four models tested: Qwen3 1.7B, Qwen3.5 2B, SmolLM3 3B and Ministral 3 3B. Every special token stayed one id, and WebLLM added no BOS. On the three models that wrote a tool call, stop strings ended generation as asked. Streaming with usage, `interruptGenerate()` and an early `break` all worked.

The chat path changed the prompt for SmolLM3 and Ministral. B3 therefore tests rendered prompts as text against the pinned official templates, and the WebLLM engine gains raw-prompt support in a follow-up. S2 did not test constraints on the raw-prompt path or a Llama-family template, so the first raw-prompt work checks both.

**D4. One handler per format family, chosen from a model registry.** A handler has five parts: `render` (tools, history and results into messages), `parse` (a streaming parser that returns content, reasoning and tool calls, and holds back partial openers), `constraint` (the `structural_tag` tree or grammar for a given tool choice), `thinking` (how to switch reasoning on or off and how to find it) and `resultTurn` (where tool results go). Version 0.1 ships hermes-json (Qwen2.5, Qwen3, Hermes, SmolLM3, Granite 4). Version 0.2 adds qwen-xml (Qwen3.5, with a MiniCPM5 variant), mistral-bracket (Ministral 3) and pythonic (LFM2, LFM2.5), in the order M0's results favour. Llama JSON, Gemma's call DSL and Phi wait until a live check confirms their output format. Users can register their own handler.

**D5. Two strategies, chosen per model by measurement.** The `envelope` strategy is buildanagent's JSON envelope, generalised; the `native` strategy uses the model's handler with a lazy constraint that starts at the call opener and keeps a free answer path. Every model's registry entry names its default strategy, and the default is whichever measured better. Callers can override it. Reason: the envelope is the only strategy with a passing record, and the research cannot yet say whether the native format or the forced choice explains the native bridge's mixed results. M0 ran the 2×2 (envelope or native, crossed with a lazy trigger or a forced choice) on Qwen3.5 2B, MiniCPM5 2B and SmolLM3 3B ([report](../research/format-choice-experiment/README.md)). The forced choice moved no model, so the native strategy keeps its lazy trigger. The envelope beat the native format on Qwen3.5 under a forced choice (40% against 15% of 95 runs), and no pair passed, so all three models default to the envelope and are marked unsupported for tool calling.

**D6. The request planner honours tool choice and parallel calls outside the template.** No chat template expresses `tool_choice`, so the request planner (B8a and B8b) drops the tools for `none`, forces a call with a hard constraint for `required` and for a named tool, and uses the lazy constraint for `auto`. It honours `parallel_tool_calls: false` by constraining to one call. It mints ids as `call_<n>`, since no template carries them, and maps results back by id. It validates every call's arguments against the tool's schema and reports a mismatch as `bad-arguments`, because lazy constraints and tolerant parsing can let one through. A caller's `response_format` together with tools works on the envelope; the native strategy rejects that combination with an error that names the envelope.

**D7. The core depends on a small engine interface, and WebLLM is the only engine in 0.1.** The interface streams text with abort, reports usage, and declares which constraints it accepts (`structural_tag`, `grammar`, `json_schema`, `regex` or none) and whether it takes a raw prompt. A fake engine that replays recorded outputs backs every offline test. Transformers.js, wllama and Chrome's Prompt API wait until the interface has carried WebLLM through a release.

**D8. One surface ships in 0.1: `createFetch()`.** `createFetch(engine, options)` answers `POST <baseURL>/chat/completions` with real streaming. On the native strategy, text streams as soon as the parser knows a reply opens without a call. On the envelope, an incremental reader decodes the answer's JSON string as it arrives, and a tool call goes out whole. The fetch route already serves the AI SDK through `createOpenAI({ fetch }).chat(id)`, so the native `LanguageModelV4` provider (B11) waits for 0.2, where it adds typed tool choice and stream parts. Adapters for the OpenAI Agents SDK and Google ADK come later still.

**D9. Stack: TypeScript, ESM only, pnpm, Vitest, Biome, Node 22 for tooling.** The package is browser-first, `sideEffects: false`, with `@mlc-ai/web-llm` as a peer dependency pinned to a tested range. The stack matches buildanagent's, so its code and tests move with little change. S1 records it as ADR 0002.

**D10. Measurements run on the owner's hardware, never in hosted CI.** Hosted CI runs the offline tests and the CPU real-model tier (D14); neither produces a pass rate. The measurement harness (M2) runs in a real Chrome with WebGPU, writes JSONL results, and the owner starts each run. A model passes at 80% of a full run. A short screen only decides whether a full run is worth doing, because buildanagent's SmolLM3 screen said 14 of 19 and the full run said 54 of 95. Every pass rate carries a 95% Wilson interval, since 100 runs leave roughly ±8 points near 80%. Every measurement todo commits its hypotheses and decision rule before its first run, and the harness refuses a full run without them. M3a repeats Qwen3 on a second machine with an integrated GPU, because all evidence so far comes from one M1 Pro and one Chrome version.

**D11. Copied code keeps its provenance.** Code copied from buildanagent goes in under MIT with a note in the commit. Upstream chat templates and `mlc-chat-config.json` files used as test fixtures stay Apache-2.0, sit under `test/fixtures/upstream/` with a `LICENSE-APACHE` and a `THIRD-PARTY-NOTICES.md` entry naming their source commit and SHA-256.

**D12. Tolerant parsing never turns an answer into a call.** A bare `{"name","arguments"}` object counts as a tool call only when tools were offered, the name matches one of them, the object is the whole reply, and the caller set no `response_format`. Otherwise it stays content. Reason: buildanagent's SmolLM3 runs show such objects are real calls often enough to recover, but a user who asks for JSON must still get JSON.

**D13. One generation at a time, in arrival order.** WebLLM runs one generation per loaded model, so `createFetch()` queues concurrent requests first in, first out. Aborting a queued request removes it; aborting the running one stops the engine and starts the next.

**D14. Every implementation is backed by tests against real models.** The owner set this rule on 2026-12-06. Offline tests stay, but every model output they replay was recorded from a real model, with its model, revision, engine and date; synthetic strings appear only in stream-splitting and malformed-input tests and are marked as such. Every implementation todo has its own real-model test cases, the planner, validation, `fetch` route and registry included, not only the format handlers. Real models run in two tiers, and a todo is done only when its cases pass in each tier that can run them:
- **CPU tier, every pull request (C1).** The same open families run on CPU in CI through the engine S3 picks, most likely llama.cpp with GGUF builds, from a raw prompt the handler renders. It proves that each prompt is understood and each real reply parses. It cannot run WebLLM, because headless Chrome's software GPU lost the device as soon as WebLLM 0.2.89 began generating (tried on 2026-12-05 with Qwen3 0.6B and SmolLM2 360M). Its quantization and kernels also differ from WebLLM's, so it says nothing about WebLLM pass rates.
- **WebGPU tier, nightly, before every release, and on pull requests the owner labels `gpu-test` (C2).** WebLLM runs in real Chrome on a self-hosted runner on the owner's Mac, which the owner chose on 2026-12-06. It covers what the CPU tier cannot: WebLLM's prompt path, `structural_tag` constraints, streaming, abort and the q4f16 builds. The job refuses fork pull requests and holds no secrets.

Full measurements (M0, M2, M3) stay separate: they decide pass rates, and the two tiers decide whether the code is correct.

## 5. Order of work

Version 0.1 is the first block; the second block is 0.2 and starts after R1, in the order M0 and M3b favour.

| ID | Todo | Depends on | Size |
|---|---|---|---|
| S1 | Stack ADR, package skeleton, `make check` and CI wired | — | S |
| S3 | Spike: pick the CPU engine for real-model tests and measure it on a hosted runner | S1 | S |
| C1 | CPU real-model tier in CI on every PR, with record mode for fixtures | S3, B1 | M |
| M0 | Format-by-choice 2×2 on buildanagent's existing spike, hypotheses first (owner's machine) | S1 | M |
| S2 | Spike: raw-prompt tokenization, BOS and stop strings in WebLLM 0.2.89 (owner's machine) | S1 | S |
| B1 | Core types: OpenAI wire types, internal messages, engine interface, fake engine | S1 | M |
| B2 | Handler contract, streaming parser with opener holdback, reasoning extraction | B1 | M |
| B3 | Template oracle tests for the path S2 chose | B1, S2 | M |
| B4 | `envelope` strategy with incremental answer streaming and the D12 guard | B2, B3, C1 | M |
| B5a | hermes-json render and streaming parse | B2, B3, C1 | M |
| B5b | hermes-json `structural_tag` constraints per tool choice | B5a | S |
| B8a | Request planner: tool choice, parallel calls, ids, results, `response_format` rule | B4, B5b | M |
| B8b | Argument validation and the context-window check | B8a | S |
| B9 | WebLLM engine adapter: main-thread and worker engines, abort, usage, `GrammarMatcherInitError` mapping | B1 | M |
| B10a | `createFetch()` route, SSE framing, errors and the request queue | B8b, B9 | M |
| B10b | Incremental streaming, leak tests and client compatibility suites | B10a | M |
| C2 | WebGPU real-model tier: WebLLM in Chrome on the owner's self-hosted runner | B9, B10a | M |
| B12 | Model registry with the 0.1 entries and the unmeasured guard | B8a | S |
| M1 | Parser recovery study on buildanagent's recorded outputs (offline) | B4, B5a | S |
| M2 | Measurement harness with intervals, per-turn timing and the hypotheses gate | B10b, B12 | M |
| M3a | Qwen3 reproduction on both suites and a second machine | M2 | M |
| M3b | Full runs for the 0.1 models; the first published table | M3a | M |
| R1 | 0.1.0-alpha: README, examples, results table, WebLLM release watch, npm publish | B10b, B12, C2, M3b | S |
| B6 | qwen-xml handler (Qwen3.5) with the MiniCPM5 variant | B5b, M0 | M |
| B7 | mistral-bracket and pythonic handlers | B5b, M0 | M |
| B11 | `LanguageModelV4` provider | B8b, B9, R1 | M |

S3 and C1 come before the first handler, so B4 and B5a are tested against real models from their first commit. M0 and S2 run on the owner's machine. S2 must finish before B3, which pins the templates that B4 and B5a render against. M0 should finish before any handler exists, so the plan learns whether native formats pay. B9 runs in parallel with the handlers, and M1 runs offline as soon as the parsers exist. Two chains meet at B5a: S1 → S3 → C1, and S1 → S2 → B3. From there the critical path runs B5a → B5b → B8a → B8b → B10a → B10b → M2 → M3a → M3b → R1. S2 needs the owner's WebGPU machine, so it gates the first handler as much as C1 does. M0 found no model on which a native format beat the envelope at full level, so B6 and B7 stay in 0.2, justified by format coverage.

## 6. Risks and open questions

- **The models may not cooperate.** If no model besides Qwen3 passes in M3b, 0.1 still ships, with an honest table, and the native strategy stays opt-in. M0 tells us early whether the format or the forced choice is to blame.
- **WebLLM may change under us.** Open pull request #795 adds a Qwen parser to WebLLM. The adapter should detect a WebLLM that handles a model's tools natively and still route through the bridge unless the caller opts in. The peer range stays narrow, and R1 adds a watch that opens a pull request for each new WebLLM release, so the offline suite runs against it before the range widens.
- **`GrammarMatcherInitError` and timeouts are unexplained.** Qwen3.5 0.8B and 2B failed to start a grammar, and SmolLM3 runs timed out after replying. B9 maps the error to a named failure; M0, S2 and M3b record grammar timings from `usage.extra` to find the cause.
- **Community licences restrict users.** Llama, Hermes, Gemma 3, FunctionGemma and LFM carry their own terms, and LFM adds a revenue threshold. The owner included them (D0), so the registry and the results table state each licence and link its terms. Meta's and Google's repos are gated, so CI downloads ungated mirrors and records both the mirror and the original repo.
- **The CPU tier may not fit in CI.** If S3 finds that the useful set of models exceeds a hosted runner's time or disk budget, C1 keeps the smallest model per family on every pull request and moves the rest to C2's nightly run.
- **The GPU runner depends on the owner's machine.** Nightly results go missing when the Mac is off. The pull request gate never waits on it; R1 waits for one green run on the release commit.
- **Streaming and constraints may conflict.** Real streaming needs the parser to release text before the reply ends. B10b must prove with every recorded output, at several delta sizes, that no partial call tag or envelope JSON leaks into `content`.
- **Multi-turn conversations get slower each turn.** buildanagent resets WebLLM's chat on every request, so each turn reprocesses the whole conversation, and most models have a 4,096-token context. M2 records time to first token per turn, and M3b reports it, so we know whether to look for prefix-cache reuse in WebLLM before agents depend on it.
- **The research has gaps.** Phi-4-mini's and Gemma 3's call formats, the BFCL scores for small models and the 2026 papers' full methods are unverified. None of them blocks 0.1, and M0 and M3b fill the most important one with our own numbers.

Work starts with S1, the stack ADR and package skeleton, because every other todo depends on it. M0 follows at once, because its answer decides how much of 0.2 is worth building.
