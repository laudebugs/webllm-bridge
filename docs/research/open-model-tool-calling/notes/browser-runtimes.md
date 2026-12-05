# Browser LLM runtimes beyond WebLLM, and browser platform constraints (as of 5 December 2026)

Method: about 15 searches and fetches. Fetches went through a summarising tool, so quoted details come from its summaries, not a line-by-line read of each page. Release lists on GitHub showed day and month only; years are inferred from context and flagged where it matters.

## 1. Transformers.js (v3/v4): chat templates, tools, streaming, constrained decoding, speed

### Takeaway
Transformers.js 4.x is a credible second engine. It has a rewritten C++ WebGPU runtime, `tools` in `TextGenerationPipeline` (4.2.0) and an experimental logits-processor package for JSON schema, JSON object and regex constraints (4.3.0). It has no grammar (GBNF/CFG) support, and the only head-to-head numbers I found show it slower than WebLLM in decode.

### Cited Findings
- Licence Apache-2.0. — [GitHub repo](https://github.com/huggingface/transformers.js)
- v4 preview reached npm on 9 Feb 2026 under the `next` tag; the post says the WebGPU runtime was "completely rewritten in C++" and tested with the ONNX Runtime team across about 200 architectures. — [HF blog: Transformers.js v4](https://huggingface.co/blog/transformersjs-v4)
- Release history (day/month from the releases page; years inferred): 4.0.0 on 30 Mar (new C++ WebGPU runtime, `ModelRegistry`, `env.fetch`); 4.1.0 on 23 Apr (Gemma 4, cached generation via `past_key_values`, `q1`/`q2` dtypes); 4.2.0 on 23 Apr ("Added `tools` to `TextGenerationPipeline`", PR #1655); 4.3.0 on 16 Sep (experimental structured-output package, WebGPU on Safari 26+); 4.3.1 on 7 Oct; 4.3.2 on 28 Oct (latest on the list I read; LFM3 support). 3.8.1 was 2 Dec 2025. A 4.4.0-next.1 build is referenced in the README. — [Releases](https://github.com/huggingface/transformers.js/releases), [README](https://github.com/huggingface/transformers.js)
- Structured output: package `@huggingface/transformers-structured-output`, experimental and dependency-free. A `StructuredOutputProcessor` is built from `generator.tokenizer` plus a schema and passed as `logits_processor`. It supports JSON schema, JSON object and regex. Limits: one generated sequence at a time, and `max_new_tokens` must be large enough for the output to finish. The release page mentions no grammar/BNF constraint. — [Releases, 4.3.0](https://github.com/huggingface/transformers.js/releases)
- Third-party coverage says `apply_chat_template` demos (Granite, Gemma 4 workers) use `add_generation_prompt`, `return_dict` and `enable_thinking`. I found no release note describing a v4 change to `apply_chat_template` itself. Older v3-era commits set defaults for `tools` and `documents` in it (secondary). — search result summary of [Granite WebGPU worker](https://huggingface.co/spaces/ibm-granite/Granite-4.0-WebGPU/blob/main/src/worker.js) and the [Gemma-4 WebGPU worker](https://huggingface.co/spaces/shreyask/Gemma-4-WebGPU/blob/main/src/worker.js), unverified
- The v4 post reports about 60 tokens/s for GPT-OSS 20B (q4f16) on an M4 Pro Max (vendor claim). — [HF blog](https://huggingface.co/blog/transformersjs-v4)
- WebGPU use is `device: 'webgpu'`; the docs call it experimental in non-Chromium browsers and say global WebGPU support was about 85% as of March 2026. — [Transformers.js WebGPU guide](https://huggingface.co/docs/transformers.js/guides/webgpu)
- Performance vs WebLLM: a 2026 speculative-decoding paper measured Qwen2.5-0.5B decode at 40.56 ms/token for Transformers.js 3.8.1 against 20.15 ms for WebLLM on a laptop GPU, so WebLLM was roughly 2x faster there. This used v3.8.1, not v4. — [arXiv 2610.39761](https://arxiv.org/pdf/2610.39761) (via search summary; not read in full)
- A separate 2026 paper (LlamaWeb, a llama.cpp WebGPU backend) reports its own decode 54% above WebLLM and 69% above Transformers.js, but prefill at 49% of WebLLM and 79% of Transformers.js. Self-benchmark by a competing engine. — [arXiv 2605.20706](https://arxiv.org/pdf/2605.20706) (search summary)
- A blog claiming WebLLM beats Transformers.js by a wide margin gives no reproducible method. — [zenvanriel.com](https://zenvanriel.com/ai-engineer-blog/transformers-js-vs-web-llm-which-is-faster/) (secondary, weak)

### Inferences
- Because `tools` and `apply_chat_template` both exist, a bridge can either use the pipeline's `tools` or render the template itself and parse the model's own tool-call text. Which one works for a given model depends on its template.
- The constraint is a logits processor, so it is token-level but limited to schema, JSON and regex. A free-form tool-call syntax (for example Hermes `<tool_call>` tags) would need a regex or a schema-wrapped format, not a grammar.
- Speed evidence is thin and mostly pre-v4. Treat "WebLLM is faster" as likely but unmeasured for v4.

### Gaps
- Streaming API details (`TextStreamer`, abort via `StoppingCriteria`/`InterruptableStoppingCriteria`) were not fetched this round. I know them from background knowledge only, so they are not cited here.
- Exact `tools` argument shape and how tool-call output is parsed in `TextGenerationPipeline` (PR #1655): not read.
- Number and quality of tool-capable q4 1-4B models under `onnx-community`: not enumerated.
- Any v4.4 stable release or changes after 28 Oct 2026: not seen.

## 2. wllama (llama.cpp in WASM)

### Takeaway
wllama is MIT-licensed, caches models in OPFS and offers an OpenAI-compatible API with tool calling and WebGPU in its 4.x line. Grammar/GBNF and a raw completion API are not documented on the pages I read, so both need a check in the source or types.

### Cited Findings
- Licence MIT. README states "V4 is out", lists an OpenAI-compatible API and tool-calling support. — [wllama repo](https://github.com/ngxson/wllama)
- WebGPU: enabled automatically, all layers offloaded by default; `n_gpu_layers` splits or disables it. — [wllama repo](https://github.com/ngxson/wllama)
- A single wasm instance has 4 GB of memory, but larger GGUF files load by spreading across workers, which needs multi-thread mode. Multi-thread needs COOP and COEP headers; the library falls back to a single-thread build otherwise, where an over-4 GB model fails to load. — [wllama repo](https://github.com/ngxson/wllama)
- Models are cached in OPFS with multi-connection, resumable downloads. — [wllama repo](https://github.com/ngxson/wllama)
- The releases page lists 4.0.0 as "Latest" at 22 Nov (year not shown; presumably 2026), after 3.13.0 on 8 Nov. The 4.0.0 notes include mixed CPU+WebGPU inference for models that don't fit in the GPU. — [wllama releases](https://github.com/ngxson/wllama/releases)

### Inferences
- A bridge that renders a model's own chat template and sends a raw prompt would need a raw completion call. wllama is built on llama.cpp, which has one, but I did not confirm wllama's exposed method.
- The 4 GB-per-instance limit and COOP/COEP requirement matter for 3-4B q4 models (about 2-2.5 GB, so they fit in one instance).
- The 3.x to 4.0 jump in two weeks and the "year not shown" caveat make the release dates uncertain.

### Gaps
- GBNF/grammar and sampling-time constraint support: the README summary did not mention it. Not verified either way.
- Raw completion API name and signature, and chat-template handling: not found.
- Verified year of the 4.0.0 release: not shown on the page.
- Any measured wllama vs WebLLM speed: none found.

## 3. MediaPipe LLM Inference, LiteRT-LM web, ONNX Runtime GenAI web

### Takeaway
MediaPipe's web LLM API is in maintenance-only mode and Google points users to LiteRT-LM's JavaScript API (WASM + WebGPU, announced 19 May 2026). Its tool-calling and constraint support for the web API is unconfirmed. ONNX Runtime GenAI has no confirmed browser package; browser ONNX LLMs run through ONNX Runtime Web, mostly via Transformers.js.

### Cited Findings
- The MediaPipe LLM Inference web guide says the API is in maintenance-only mode and recommends moving to the LiteRT-LM JavaScript API. One page variant (older or differently worded) says only Android and iOS are deprecated. — [MediaPipe web guide](https://developers.google.com/edge/mediapipe/solutions/genai/llm_inference/web_js), [overview](https://developers.google.com/edge/mediapipe/solutions/genai/llm_inference/index)
- A Google developers blog post dated 19 May 2026 says LiteRT-LM pipelines are "now fully accessible on the web (WASM) through our JavaScript API", powered by WebGPU, with up to 76 tokens/s decode on a MacBook Pro for Gemma 4 E2B. It describes function calling and constrained decoding as runtime features but does not say the JS API exposes them, and gives no JS-API licence. — [Google Developers Blog](https://developers.googleblog.com/en/blazing-fast-on-device-genai-with-litert-lm/)
- ONNX Runtime Web has a WebGPU backend (launched in ORT 1.17); WebGL is in maintenance mode. — [ONNX Runtime blog](https://opensource.microsoft.com/blog/2024/02/29/onnx-runtime-web-unleashes-generative-ai-in-the-browser-using-webgpu/), [onnxruntime-web README](https://unpkg.com/onnxruntime-web@1.27.0/README.md)
- A third-party mirror of onnxruntime-genai docs describes a WebGPU provider and points to `onnxruntime-web`; treat as unverified. — [mintlify mirror](https://www.mintlify.com/microsoft/onnxruntime-genai/acceleration/webgpu)

### Inferences
- LiteRT-LM web is the Google path for Gemma-family models and could be a later third engine, but it is too new and under-documented for a first adapter.
- The practical ONNX path is Transformers.js, so a separate ORT GenAI adapter looks unnecessary.

### Gaps
- LiteRT-LM JS API surface (tools, constraints, raw prompt), npm package name, licence, model formats: not found.
- A confirmed ORT GenAI JS/browser release: not found.
- An end-of-life date for the MediaPipe web API: none found.

## 4. Chrome built-in AI Prompt API (Gemini Nano), Firefox/Edge/Safari

### Takeaway
The spec explainer defines open-loop tool use (`tools`, `tool-call` and `tool-response` message types) and `responseConstraint` (JSON schema or RegExp). Chrome's own docs page documents only `responseConstraint`, so whether Chrome ships tool use is unconfirmed. The API is Chrome (and experimentally Edge) desktop only.

### Cited Findings
- Chrome docs: `responseConstraint` takes a JSON Schema (the page also says a regular expression) on `prompt()`/`promptStreaming()`; `promptStreaming()` returns a `ReadableStream`; abort signals work on `create()`, `prompt()`/`promptStreaming()` and `clone()`. The page says the API "is still being developed" and does not mention tool use. Web availability is listed from Chrome 148 (extensions from 138). Page last updated 21 Oct 2026. — [Chrome Prompt API docs](https://developer.chrome.com/docs/ai/prompt-api)
- Requirements: Windows 10/11, macOS 13+, Linux, or ChromeOS on Chromebook Plus; Android and iOS not supported. At least 22 GB free on the profile volume, and either more than 4 GB VRAM or 16 GB+ RAM with 4+ cores; the model is removed if free space falls below 10 GB; the initial download needs an unmetered connection. — [Chrome Prompt API docs](https://developer.chrome.com/docs/ai/prompt-api)
- The WebML Community Group explainer has a "Tool use" section: the `tools` option on `LanguageModel.create()` takes `name`, `description` and `inputSchema` (JSON Schema, `type: "object"`); `expectedOutputs` must include `{type: "tool-call"}` and `expectedInputs` `{type: "tool-response"}`. A `LanguageModelToolCall` has `callId`, `name`, `arguments`. Open loop only: the app runs the tool and returns the result. Closed-loop `execute` is future work, "not yet part of the specification or implemented in browsers." — [prompt-api README](https://raw.githubusercontent.com/webmachinelearning/prompt-api/main/README.md), [repo](https://github.com/webmachinelearning/prompt-api)
- `responseConstraint` failure: the method rejects with a `SyntaxError` `DOMException`. — [prompt-api README](https://raw.githubusercontent.com/webmachinelearning/prompt-api/main/README.md)
- Status: developed in the WebML CG, not a Working Group deliverable; "experimentally available in Google Chrome and Microsoft Edge". Positions links exist for Mozilla (standards-positions #1213) and WebKit (#495); I did not read their content. — [repo](https://github.com/webmachinelearning/prompt-api)

### Inferences
- Gemini Nano via the Prompt API offers a no-download-cost engine for users who have it, but it cannot take a raw prompt or an arbitrary open model. It fits a bridge only as a "native tools" engine type, not as an engine that renders a model's own template.
- The Chrome docs and the explainer disagree by omission on tool use. Detect `tools` support at runtime rather than assuming it.

### Gaps
- Whether Chrome 148+ accepts `tools` today: not confirmed from a Chrome source.
- Mozilla and WebKit positions: links only.
- Edge-specific documentation (it may use Phi-based on-device models): not fetched.

## 5. WebGPU availability, shader-f16, memory limits

### Takeaway
By late 2026 WebGPU is on by default in Chrome/Edge desktop and Android, Safari 26 across Apple platforms, and Firefox on Windows and macOS. Linux and Firefox Android remain partial. I found nothing on `shader-f16` or buffer-limit numbers.

### Cited Findings
- Chromium: Mac, Windows (x86/x64) and ChromeOS since 113; Android 12+ on ARM/Qualcomm/Intel since 121 (Imagination, Android 16+, since 139); Linux Intel Gen12+ since 144 and NVIDIA on Wayland (driver 535.183.01+) since 147, other Linux configurations behind a flag; Windows ARM64 behind a flag. — [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Firefox: Windows since 141; Apple Silicon Mac since 145 on macOS 26+ and 147 on all macOS; other Mac and Linux in Nightly only (Mozilla expects Linux in 2026); Android behind a flag. — [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Safari: on by default in macOS 26, iOS 26, iPadOS 26 and visionOS 26. — [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- web.dev's list gives Chrome 144, Edge 144, Firefox 141, Safari 26 for "supported in major browsers" (Chrome 144 reflects its Linux/broad claim in that page's framing). — [web.dev](https://web.dev/blog/webgpu-supported-major-browsers) (search snippet)
- Transformers.js docs: global WebGPU support was about 85% as of March 2026 per caniuse. — [Transformers.js WebGPU guide](https://huggingface.co/docs/transformers.js/guides/webgpu)
- Transformers.js 4.3.0 notes WebGPU on Safari 26+. — [Releases](https://github.com/huggingface/transformers.js/releases)

### Inferences
- iOS 26 Safari makes phone-class WebGPU possible, but memory per tab (not researched) will be the binding limit for 3-4B models.
- Since WebGPU is not universal, an engine-agnostic core with a CPU/WASM fallback (wllama, Transformers.js WASM) has real value.

### Gaps
- `shader-f16` availability per browser/OS: the wiki summary omitted it; not verified.
- `maxBufferSize`, `maxStorageBufferBindingSize` and typical per-adapter values for 1-4B models: not researched.
- Per-tab memory limits on iOS and Android: not researched.

## 6. Model download and caching, storage, cross-origin isolation, sizes

### Takeaway
Cache API, IndexedDB and OPFS share one per-origin quota and eviction policy. Quotas are generous (Chrome up to 60% of disk), but unpersisted data is evictable all-at-once, so a bridge should request persistence and handle `QuotaExceededError`. Cross-origin isolation matters for wllama's multi-thread build.

### Cited Findings
- Quotas for IndexedDB, Cache and OPFS: Firefox best-effort the smaller of 10% of disk or 10 GiB (50% of disk persistent); Chrome/Chromium up to 60% of disk; Safari about 60% of disk in browser apps (about 15% in WebViews). — [MDN storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- Default storage is best-effort. Under pressure the browser evicts least-recently-used non-persistent origins, deleting all of an origin's data at once. Safari deletes script-written data after seven days without user interaction when cross-site tracking prevention is on. `navigator.storage.persist()` requests persistence (Firefox prompts; Chromium and Safari decide automatically). Exceeding quota throws `QuotaExceededError`. — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- MDN does not compare OPFS with the Cache API; both sit under the same quota. — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- Transformers.js v4 adds `ModelRegistry` to inspect files, sizes and cache status before loading. — [HF blog](https://huggingface.co/blog/transformersjs-v4)
- wllama stores models in OPFS; multi-thread needs COOP/COEP. — [wllama repo](https://github.com/ngxson/wllama)
- Chrome's Prompt API model needs 22 GB free and is evicted below 10 GB free. — [Chrome docs](https://developer.chrome.com/docs/ai/prompt-api)

### Inferences
- Chrome and Firefox persistence behaviour differ (Firefox asks the user), so the bridge should expose "persist requested/granted" state and not assume success.

### Gaps
- Typical q4 file sizes for 1-4B models (for example about 0.6-0.9 GB for a 1B, 2-2.5 GB for a 3-4B): I did not source any figure, so none are asserted here.
- WebLLM's own cache choice (Cache API in my recollection, uncited) and WebLLM sharding: not verified.
- Whether COOP/COEP is needed by Transformers.js multi-thread WASM fallback: not checked.

## 7. Workers, service workers, abort and streaming

### Takeaway
WebLLM already ships a web-worker engine and, since v0.2.81, a `ServiceWorkerEngine`; Chrome's Prompt API has native `AbortSignal` and `ReadableStream` streaming. For the other engines I have no cited worker/abort details.

### Cited Findings
- WebLLM: web-worker support since v0.2.0; v0.2.81 overhauled worker lifecycle and added `ServiceWorkerEngine`; v0.2.85 registers service-worker handlers at startup so restarted workers can take requests; v0.2.89 exposes tokenization through the engine and worker APIs. — [web-llm releases](https://github.com/mlc-ai/web-llm/releases)
- Prompt API: `AbortSignal` on `create`, `prompt`, `promptStreaming`, `clone`; streaming returns a `ReadableStream`. — [Chrome docs](https://developer.chrome.com/docs/ai/prompt-api)
- Transformers.js example apps run models in a worker (the Granite and Gemma demos are `worker.js` files). — [Granite demo](https://huggingface.co/spaces/ibm-granite/Granite-4.0-WebGPU/blob/main/src/worker.js) (search listing only)

### Inferences
- An engine-agnostic core should specify its own contract: an async-iterable stream plus `AbortSignal`, with the adapter responsible for mapping to each engine's interrupt mechanism and worker hop.
- WebGPU in service workers is not something I verified; do not assume it.

### Gaps
- Abort mechanics in WebLLM (`interruptGenerate`) and Transformers.js, wllama's abort: not fetched.
- WebGPU availability inside service workers and shared workers: not researched.

## 8. Per-runtime summary: licence, activity, raw prompt, constraints, and the bridge decision

### Takeaway
Evidence favours an engine-agnostic core with WebLLM as the first adapter: at least three engines (WebLLM, Transformers.js 4.x, wllama 4.x) are active, differ on constraints, and cover different devices, while the Prompt API has its own native tool path.

### Cited Findings
| Runtime | Licence | Latest seen | Constraints | Raw-prompt API |
|---|---|---|---|---|
| WebLLM | not fetched this round | v0.2.89, 17 Nov (year not shown) | XGrammar JSON-schema/grammar and structural tags (v0.2.81); `tools` in OpenAI-style API (v0.2.81) | not checked |
| Transformers.js | Apache-2.0 | 4.3.2, 28 Oct 2026 | logits-processor package: JSON schema, JSON object, regex; no grammar listed | `apply_chat_template` plus generate; raw call not checked |
| wllama | MIT | 4.0.0, 22 Nov (year not shown) | not documented on pages read | not documented on pages read |
| Chrome Prompt API | browser feature | Chrome 148+ | `responseConstraint` (JSON schema or RegExp); `tools` in spec | none: no custom model or template |
| MediaPipe web | not fetched | maintenance-only | not checked | not checked |
| LiteRT-LM web | not stated | announced 19 May 2026 | not stated for JS | not stated |

Sources: [web-llm releases](https://github.com/mlc-ai/web-llm/releases), [Transformers.js releases](https://github.com/huggingface/transformers.js/releases), [wllama](https://github.com/ngxson/wllama), [Chrome docs](https://developer.chrome.com/docs/ai/prompt-api), [MediaPipe web guide](https://developers.google.com/edge/mediapipe/solutions/genai/llm_inference/web_js), [LiteRT-LM blog](https://developers.googleblog.com/en/blazing-fast-on-device-genai-with-litert-lm/).

### Inferences
- Core abstractions an engine-agnostic design would need: (a) text-in/text-out streaming with abort, (b) a capability flag for "accepts raw prompt", (c) a capability flag for constraint kind (grammar, JSON schema, regex, none), and (d) an optional "native tools" path for engines that parse tool calls themselves (Prompt API, Transformers.js `tools`). That is my design inference, not a source claim.
- Constraint portability is the main risk: WebLLM (XGrammar) is the richest; Transformers.js has no grammar, so tool-call formats must be expressible as JSON schema or regex there.
- WebLLM's maintenance looks active (release in mid-Nov 2026 with new model support), but I did not confirm its year or licence this round.

### Gaps
- WebLLM licence (believed Apache-2.0, not verified in this pass) and raw-prompt completion API.
- Any engine's exact raw-completion function names.
- Independent, same-hardware benchmark of WebLLM vs Transformers.js v4 vs wllama 4: none found; the available numbers come from different papers and mixed versions.
- Firefox, Edge and Safari equivalents to the Prompt API: only the standards-position links were seen, not their content.
