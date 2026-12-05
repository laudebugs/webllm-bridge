# Build a bridge that gives every WebLLM model OpenAI tool calling in its own format

- **Status:** Draft
- **Date:** 2026-12-05
- **Baseline:** `main` at `1c14365`, inspected 2026-12-05
- **Asked for by:** the owner, 2026-12-05: "develop a plan to build out this model bridge so that other open models can be used with webllm"
- **Builds on:** [research/open-model-tool-calling](../research/open-model-tool-calling/README.md) and its [fact-check log](../research/open-model-tool-calling/fact-check-open-model-tool-calling.md)
- **Todos:** [S1](../todos/ready/S1-stack-and-package-skeleton.md), [S2](../todos/ready/S2-spike-raw-prompt-tokens.md), [B1](../todos/ready/B1-core-types-and-fake-engine.md), [B2](../todos/ready/B2-handler-contract-and-stream-parser.md), [B3](../todos/ready/B3-template-oracle-tests.md), [B4](../todos/ready/B4-envelope-strategy.md), [B5](../todos/ready/B5-hermes-json-handler.md), [B6](../todos/ready/B6-qwen-xml-handler.md), [B7](../todos/ready/B7-mistral-and-pythonic-handlers.md), [B8](../todos/ready/B8-request-planner.md), [B9](../todos/ready/B9-webllm-engine-adapter.md), [B10](../todos/ready/B10-fetch-transport.md), [B11](../todos/ready/B11-ai-sdk-provider.md), [B12](../todos/ready/B12-model-registry.md), [M1](../todos/ready/M1-parser-recovery-study.md), [M2](../todos/ready/M2-measurement-harness.md), [M3](../todos/ready/M3-first-measurement.md), [R1](../todos/ready/R1-first-alpha-release.md)

## 1. Goal

A developer who loads an open model in WebLLM gets OpenAI-compatible tool calls from it with no server and no key, through an in-process `fetch` or a Vercel AI SDK provider. As of December 2026, WebLLM 0.2.89 accepts `tools` only for five Hermes 7–8B builds and throws for every other model. The library therefore never passes `tools` to WebLLM. It writes each model family's own tool prompt, constrains the reply where that helps, and parses the reply back into `tool_calls`.

The research found that the formats are tractable and the models are the hard part. Only Qwen3 1.7B and 4B have passed an 80% bar so far, and they passed on a generic JSON envelope, not on their native format. We therefore judge the library on two counts. First, every supported family renders and parses exactly as its official chat template says, which offline tests prove. Second, a published table gives each model's measured pass rate, with its date and setup. Version 0.1 is done when the library reproduces buildanagent's Qwen3 results through the new architecture and the table lists at least six models measured the same way.

## 2. What the system does today

On 2026-12-05 this repository holds only the scaffold and the research. The closest working code is in buildanagent, which this plan copies from under the MIT option of its "Apache-2.0 OR MIT" licence ([report §Reusable code](../research/open-model-tool-calling/README.md#buildanagents-code-and-data-are-the-head-start-under-their-own-licences)):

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

**D1. The library promises correct plumbing, and publishes measured reliability per model.** The README never claims that an unmeasured model works. The pass table lives in `docs/reference/model-results.md`, generated from committed result files, and each row names the WebLLM version, browser, machine, suite version and date.

**D2. The bridge never passes `tools` to WebLLM.** It builds the prompt itself and calls WebLLM with `response_format` set, or with a raw prompt once S2 shows that path works. Reason: the `tools` path rejects every model but five Hermes builds, forbids a custom system message, and forces a JSON array even on Hermes.

**D3. The prompt goes through the chat path first, and the raw-prompt path replaces it only if S2 passes.** `engine.completions.create({ prompt })` would let the bridge render the official template exactly. We do not yet know whether WebLLM tokenizes special-token strings in a raw prompt as single tokens, or whether it adds BOS. Until S2 answers both, handlers write their tool prompt into the system message and their history into ordinary turns, as buildanagent's native bridge does. B3's tests compare that prompt with the official template.

**D4. One handler per format family, chosen from a model registry.** A handler has five parts: `render` (tools, history and results into messages), `parse` (a streaming parser that returns content, reasoning and tool calls, and holds back partial openers), `constraint` (the `structural_tag` tree or grammar for a given tool choice), `thinking` (how to switch reasoning on or off and how to find it) and `resultTurn` (where tool results go). The first handlers are hermes-json (Qwen2.5, Qwen3, Hermes, SmolLM3, Granite 4), qwen-xml (Qwen3.5, with a MiniCPM5 variant), mistral-bracket (Ministral 3) and pythonic (LFM2, LFM2.5). Llama JSON, Gemma's call DSL and Phi wait until a live check confirms their output format. Users can register their own handler.

**D5. Two strategies, chosen per model by measurement.** The `envelope` strategy is buildanagent's JSON envelope, generalised; the `native` strategy uses the model's handler with a lazy constraint that starts at the call opener and keeps a free answer path. Every model's registry entry names its default strategy, and the default is whichever measured better. Callers can override it. Reason: the envelope is the only strategy with a passing record, and the research cannot yet say whether the native format or the forced choice explains the native bridge's mixed results.

**D6. The request planner honours tool choice and parallel calls outside the template.** No chat template expresses `tool_choice`, so the request planner (B8) drops the tools for `none`, forces a call with a hard constraint for `required` and for a named tool, and uses the lazy constraint for `auto`. It honours `parallel_tool_calls: false` by constraining to one call. It mints ids as `call_<n>`, since no template carries them, and maps results back by id.

**D7. The core depends on a small engine interface, and WebLLM is the only engine in 0.1.** The interface streams text with abort, reports usage, and declares which constraints it accepts (`structural_tag`, `grammar`, `json_schema`, `regex` or none) and whether it takes a raw prompt. A fake engine that replays recorded outputs backs every offline test. Transformers.js, wllama and Chrome's Prompt API wait until the interface has carried WebLLM through a release.

**D8. Two surfaces ship in 0.1: `createFetch()` and a `LanguageModelV4` provider.** `createFetch(engine, options)` answers `POST <baseURL>/chat/completions` with real streaming: text streams as soon as the parser knows a reply opens without a call. The AI SDK provider sits under `webllm-bridge/ai-sdk` and maps the same core to `doGenerate` and `doStream`. Adapters for the OpenAI Agents SDK and Google ADK come after 0.1.

**D9. Stack: TypeScript, ESM only, pnpm, Vitest, Biome, Node 22 for tooling.** The package is browser-first, `sideEffects: false`, with `@mlc-ai/web-llm` as a peer dependency pinned to a tested range. The stack matches buildanagent's, so its code and tests move with little change. S1 records it as ADR 0002.

**D10. Measurements run on the owner's hardware, never in CI.** CI runs only offline tests against the fake engine and recorded outputs. The measurement harness (M2) runs in a real Chrome with WebGPU, writes JSONL results, and the owner starts each run. A model passes at 80% of a full run; a short screen only decides whether a full run is worth doing, because buildanagent's SmolLM3 screen said 14 of 19 and the full run said 54 of 95.

**D11. Copied code keeps its provenance.** Code copied from buildanagent goes in under MIT with a note in the commit. Upstream chat templates and `mlc-chat-config.json` files used as test fixtures stay Apache-2.0, sit under `test/fixtures/upstream/` with a `LICENSE-APACHE` and a `THIRD-PARTY-NOTICES.md` entry naming their source commit and SHA-256.

## 5. Order of work

| ID | Todo | Depends on | Size |
|---|---|---|---|
| S1 | Stack ADR, package skeleton, `make check` and CI wired | — | S |
| S2 | Spike: raw-prompt tokenization, BOS and stop strings in WebLLM 0.2.89 (owner's machine) | S1 | S |
| B1 | Core types: OpenAI wire types, internal messages, engine interface, fake engine | S1 | M |
| B2 | Handler contract, streaming parser with opener holdback, reasoning extraction | B1 | M |
| B3 | Template oracle tests: pinned upstream templates, `@huggingface/jinja`, WebLLM prompt-path port | B1 | M |
| B4 | `envelope` strategy, ported from buildanagent's manual bridge | B2, B3 | M |
| B5 | hermes-json handler with a tolerant parser and its `structural_tag` tree | B2, B3 | M |
| B6 | qwen-xml handler (Qwen3.5) with the MiniCPM5 variant | B5 | M |
| B7 | mistral-bracket and pythonic handlers | B5 | M |
| B8 | Request planner: tool choice, parallel calls, ids, result placement, context-window check | B4, B5 | M |
| B9 | WebLLM engine adapter: main-thread and worker engines, abort, usage, `GrammarMatcherInitError` mapping | B1 | M |
| B10 | `createFetch()` with real streaming | B8, B9 | M |
| B11 | `LanguageModelV4` provider | B8, B9 | M |
| B12 | Model registry: ids, handler, strategy, thinking, context window, licence | B6, B7, B8 | S |
| M1 | Parser recovery study on buildanagent's recorded outputs (offline) | B5, B6 | S |
| M2 | Measurement harness: a BFCL-style suite (simple, multiple, parallel, no-tool, multi-turn) in Chrome | B10, B12 | M |
| M3 | First measurement: Qwen3 1.7B and 4B reproduction, then the format-by-choice 2×2 on three models | M2 | M |
| R1 | 0.1.0-alpha: README, examples, results table, npm publish | B11, M3 | S |

S2, B3 and B9 can run in parallel once their dependencies land, and so can B6 and B7. M1 runs offline and can start as soon as the parsers exist. The critical path is S1 → B1 → B2 → B5 → B8 → B10 → M2 → M3 → R1.

## 6. Risks and open questions

- **The models may not cooperate.** If no model besides Qwen3 passes in M3, 0.1 still ships, with an honest table, and the native strategy stays opt-in. The 2×2 in M3 tells us whether the format or the forced choice is to blame.
- **WebLLM may change under us.** Open pull request #795 adds a Qwen parser to WebLLM. The adapter should detect a WebLLM that handles a model's tools natively and still route through the bridge unless the caller opts in. The peer range stays narrow, and each new WebLLM release reruns the offline suite before the range widens.
- **`GrammarMatcherInitError` and timeouts are unexplained.** Qwen3.5 0.8B and 2B failed to start a grammar, and SmolLM3 runs timed out after replying. B9 maps the error to a named failure; S2 and M3 record grammar timings from `usage.extra` to find the cause.
- **Licences limit the registry.** Llama, Hermes, Gemma 3, FunctionGemma and LFM carry their own terms; Qwen, SmolLM3, MiniCPM5, Ministral 3 and Gemma 4 are Apache-2.0, and Phi-4-mini is MIT. The owner decides which families the registry lists by default before B12 merges; the bridge's code works for any of them.
- **Streaming and constraints may conflict.** Real streaming needs the parser to release text before the reply ends. B10 must prove with recorded outputs that no partial call leaks into `content`.
- **The research has gaps.** Phi-4-mini's and Gemma 3's call formats, the BFCL scores for small models and the 2026 papers' full methods are unverified. None of them blocks 0.1, and M3 fills the most important one with our own numbers.

Work starts with S1, the stack ADR and package skeleton, because every other todo depends on it, directly or through B1.
