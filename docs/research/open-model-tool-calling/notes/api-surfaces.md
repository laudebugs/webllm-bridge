# API surfaces a browser tool-calling bridge should expose (as of 2026-12-05)

Method note: most evidence below comes from published npm tarballs and registry metadata (primary: the shipped `.d.ts` and `dist`), plus raw GitHub files at `main` (not a tag, so they may differ from a release). GitHub API access (`gh`) was blocked in this session, so repo trees and READMEs of vercel/ai, langchainjs and built-in-ai were not browsed directly.

## OpenAI Chat Completions wire contract for tools (streaming)

### Takeaway
openai-node 7.71.0 types give the exact request and chunk shapes; a bridge must emit `delta.tool_calls[]` entries keyed by `index`, with `id` and `function.name` on the first piece and `function.arguments` as string fragments, then `finish_reason: "tool_calls"`. The OpenAI API reference page itself could not be fetched, so wire semantics beyond the types (error body, usage chunk placement) are unverified here.

### Cited Findings
- `ChatCompletionChunk` delta carries `tool_calls?: Array<{ index: number; id?: string; type?: 'function' | 'custom'; function?: { name?: string; arguments?: string }; custom?: { name?: string; input?: string } }>` — [openai-node completions.ts (master)](https://raw.githubusercontent.com/openai/openai-node/master/src/resources/chat/completions/completions.ts)
- `ChatCompletionToolChoiceOption = 'none' | 'auto' | 'required' | AllowedToolChoice | NamedToolChoice | NamedToolChoiceCustom`; request has `parallel_tool_calls?: boolean` — same source.
- `stream_options` is `{ include_usage?: boolean; include_obfuscation?: boolean }` — same source.
- Chunk `finish_reason` is `'stop' | 'length' | 'tool_calls' | 'content_filter' | 'function_call' | null`; non-stream choice is the same without null — same source.
- Current `openai` npm is 7.71.0 (published 2026-12-05), license Apache-2.0 — [npm registry](https://registry.npmjs.org/openai)
- The client accepts `fetch?: Fetch` ("Specify a custom `fetch` function implementation") and `fetchOptions`, so an in-process transport is a supported injection point — [openai-node client.ts v7.71.0](https://raw.githubusercontent.com/openai/openai-node/v7.71.0/src/client.ts)
- OpenAI's reference URL `platform.openai.com/docs/api-reference/chat/streaming` 301-redirects to `developers.openai.com/api/reference` — [fetch result](https://platform.openai.com/docs/api-reference/chat/streaming)

### Inferences
- Bridge must buffer/parse model output per format and then emit one `tool_calls` chunk per call (id + name + full or split arguments); clients such as openai-node accumulate by `index`, so parallel calls need distinct indices.
- Support for `tool_choice` named/required and `parallel_tool_calls:false` is the bridge's job for open models (prompt text and/or grammar), since WebLLM does not enforce them (see WebLLM section).

### Gaps
- Not verified: OpenAI error body shape (`{error:{message,type,param,code}}`), exact usage-chunk shape (empty `choices` plus `usage` as the last chunk before `[DONE]`), and SSE `data: [DONE]` framing — official reference page not fetched. Treat as from memory, not cited.

## `fetch`-compatible in-process transport

### Takeaway
The injection point exists in openai-node (`fetch` option); I found no existing library that serves `/chat/completions` in-process from WebLLM.

### Cited Findings
- openai-node accepts a custom `fetch` — [client.ts v7.71.0](https://raw.githubusercontent.com/openai/openai-node/v7.71.0/src/client.ts)
- WebLLM itself exposes an OpenAI-style `engine.chat.completions.create` API (stream via `stream: true`), not a fetch hook — [WebLLM README v0.2.87](https://raw.githubusercontent.com/mlc-ai/web-llm/v0.2.87/README.md); a web search found no WebLLM option to route `/chat/completions` through a fetch adapter (search summary, secondary).

### Inferences
- Pitfalls to design for (reasoning, not sourced): return a `Response` with `ReadableStream` body and `content-type: text/event-stream`; encode `data: {...}\n\n` frames and a final `data: [DONE]\n\n`; wire `init.signal`/`Request.signal` to `engine.interruptGenerate()` and error the stream with `AbortError`; no CORS since no network; ignore base URL host.

### Gaps
- No prior art found beyond a search; not exhaustively searched GitHub (blocked). Do not claim "nobody does this".

## Vercel AI SDK provider spec and existing WebLLM providers

### Takeaway
Current spec is `LanguageModelV4` (`@ai-sdk/provider` 4.0.40, `ai` 7.1.1). The maintained WebLLM provider is `@browser-ai/web-llm` (formerly `@built-in-ai/web-llm`); it supports tools for any model by prompting for a ```` ```tool_call ```` JSON fence, not via WebLLM's native tools.

### Cited Findings
- `ai` 7.1.1 published 2026-12-04, Apache-2.0, depends on `@ai-sdk/provider` 4.0.40 (2026-12-01) — [npm ai](https://registry.npmjs.org/ai), [npm @ai-sdk/provider](https://registry.npmjs.org/@ai-sdk/provider)
- `LanguageModelV4` requires `specificationVersion: 'v4'`, `provider`, `modelId`, `supportedUrls`, `doGenerate`, `doStream` — [language-model-v4.ts (main)](https://raw.githubusercontent.com/vercel/ai/main/packages/provider/src/language-model/v4/language-model-v4.ts)
- V4 stream parts include `text-start/delta/end`, `reasoning-*`, `tool-input-start/delta/end`, `stream-start`, `response-metadata`, `finish`, `ping`, `raw`, `error`, plus `tool-call` — [stream-part.ts (main)](https://raw.githubusercontent.com/vercel/ai/main/packages/provider/src/language-model/v4/language-model-v4-stream-part.ts)
- `LanguageModelV4ToolCall = { type:'tool-call'; toolCallId; toolName; input: string (JSON text); providerExecuted?; dynamic?; providerMetadata? }`; tool choice is `{type:'auto'|'none'|'required'}` or `{type:'tool', toolName}` — [tool-call.ts](https://raw.githubusercontent.com/vercel/ai/main/packages/provider/src/language-model/v4/language-model-v4-tool-call.ts), [tool-choice.ts](https://raw.githubusercontent.com/vercel/ai/main/packages/provider/src/language-model/v4/language-model-v4-tool-choice.ts)
- `@browser-ai/web-llm` 3.0.4, published 2026-10-01, Apache-2.0, peers `ai ^7.0.0` and `@mlc-ai/web-llm ^0.2.79`; dist-tags `latest` and `v2-latest`; ESM+CJS, `sideEffects:false` — [npm registry](https://registry.npmjs.org/@browser-ai/web-llm), package.json in tarball
- Predecessor `@built-in-ai/web-llm` 1.0.1 (2025-12-30), peers `ai ^6` — [npm registry](https://registry.npmjs.org/@built-in-ai/web-llm). Repo README version table: AI SDK v5 -> 1.0.0, v6 -> 2.x, v7 -> >=3.0.0; copyright "2025 Jakob Hoeg Mørk" — [github.com/jakobhoeg/built-in-ai](https://github.com/jakobhoeg/built-in-ai)
- Its tool handling (read from shipped `dist/index.mjs`): converts function tools only (warns on others), warns `toolChoice` unsupported unless auto, builds a system prompt telling the model to emit JSON in a `tool_call` code fence ("Only request one tool call at a time"), formats results as `tool_result` fences, and parses output with regexes for ```` ```tool_call ````, `<tool_call>…</tool_call>`, and two other delimiter styles; it does not pass `tools` to WebLLM — [@browser-ai/web-llm 3.0.4 tarball](https://registry.npmjs.org/@browser-ai/web-llm/-/web-llm-3.0.4.tgz)
- It supports `CreateWebWorkerMLCEngine` (worker option) and re-exports `WebWorkerMLCEngineHandler`; abort signal calls `engine.interruptGenerate()` (signal not passed through when a worker is used) — same tarball.
- `web-llm-ai-provider` does not exist on the npm registry (404) — [registry](https://registry.npmjs.org/web-llm-ai-provider)

### Inferences
- A new bridge adds value over `@browser-ai/web-llm` by honoring native chat templates per model family, parallel calls, `toolChoice` and constrained output, none of which that provider does.

### Gaps
- Licence is Apache-2.0 per registry (the `@built-in-ai` package says "Apache License"); repo README page didn't state a type. Did not read its test suite.

## WebLLM, LangChain.js, OpenAI Agents JS, Google ADK JS, Mastra

### Takeaway
All three frameworks I inspected have a small custom-model interface a bridge can target, and the OpenAI-compatible route covers LangChain's `ChatOpenAI` and Agents JS's OpenAI models via the custom `fetch`. LangChain's `ChatWebLLM` has no tool support.

### Cited Findings
- `@mlc-ai/web-llm` 0.2.89 (2026-11-17), Apache-2.0, `type: module`; README (v0.2.87) calls function-calling "(WIP)" — [npm](https://registry.npmjs.org/@mlc-ai/web-llm), [README v0.2.87](https://raw.githubusercontent.com/mlc-ai/web-llm/v0.2.87/README.md). README documents Web Worker, Service Worker and Chrome extension engines.
- `@langchain/community` 1.1.29 (2026-05-27), MIT. `ChatWebLLM extends SimpleChatModel`, implements `_streamResponseChunks` and `_call`, throws "Function, tool, and generic messages are not supported"; no `bindTools` — [package tarball dist/chat_models/webllm.d.ts/.js](https://registry.npmjs.org/@langchain/community/-/community-1.1.29.tgz)
- `@openai/agents` 0.23.1 (2026-12-01), MIT, depends on `openai ^7.56.0`. `Model` interface: `getResponse(request): Promise<ModelResponse>`, `getStreamedResponse(request): AsyncIterable<StreamEvent>`, optional `getRetryAdvice`; `ModelProvider.getModel(name?)` — [@openai/agents-core 0.23.1 dist/model.d.ts](https://registry.npmjs.org/@openai/agents-core/-/agents-core-0.23.1.tgz)
- `@google/adk` 2.5.0 (2026-11-12), Apache-2.0. Abstract `BaseLlm` needs `generateContentAsync(llmRequest, stream?, abortSignal?): AsyncGenerator<LlmResponse>` and `connect(llmRequest)`; static `supportedModels` — [@google/adk 2.5.0 types/models/base_llm.d.ts](https://registry.npmjs.org/@google/adk/-/adk-2.5.0.tgz)
- `@mastra/core` 1.87.0 (2026-12-02), Apache-2.0 — [npm](https://registry.npmjs.org/@mastra/core). Mastra builds on the AI SDK (not verified here from source; see gaps).

### Inferences
- Priority order for adapters: (1) fetch transport (covers openai-node, `@langchain/openai`, Agents JS via `OpenAIChatCompletionsModel`/client), (2) AI SDK V4 provider (also reaches Mastra if it accepts AI SDK models), (3) thin ADK `BaseLlm` and Agents `Model`.

### Gaps
- Mastra's model interface and whether it accepts any `LanguageModelV4`: not verified. LangChain `bindTools`/`BaseChatModel` contract not read from `@langchain/core`; ADK `LlmRequest`/`LlmResponse` function-call part shapes not read; WebLLM's actual native `tools` support per model (Hermes-2-Pro etc.) not verified from source — a search summary only said WebLLM lists Hermes models and the tools path isn't proven Hermes-only (secondary).

## MCP for browser-local models

### Takeaway
Nothing found.

### Gaps
- I did not search MCP specifics. No evidence either way; MCP clients sit above the SDKs and just feed tool schemas, so the bridge needs nothing MCP-specific (inference).

## Testing offline

### Takeaway
Cannot cite specific prior art; sources confirm the building blocks exist.

### Cited Findings
- `@huggingface/jinja` 0.5.13 (2026-11-12), MIT, ESM, no dependencies — can render HF chat templates — [npm](https://registry.npmjs.org/@huggingface/jinja)
- The AI SDK ships test mocks (`MockLanguageModelV4` in `ai/test`) per this repo's vercel-ai-sdk skill; not re-verified from source here.

### Inferences
- Plan: fake `MLCEngine` returning scripted token streams; golden SSE transcripts per model family (parallel calls, split argument chunks, malformed JSON); render each model's `tokenizer_config.json` chat template with jinja and assert prompts byte-equal to what the bridge sends to `engine`; run openai-node and the AI SDK against the transport in Node with the repo's existing no-network test setup.

### Gaps
- No source on token-for-token comparison practice; this is a design proposal.

## Packaging

### Takeaway
`@browser-ai/web-llm` is a workable model: dual ESM/CJS, `sideEffects:false`, `peerDependencies` on `ai` and `@mlc-ai/web-llm`, worker handler re-exported.

### Cited Findings
- `@mlc-ai/web-llm` is `type: module`; `@browser-ai/web-llm` has `sideEffects:false` and exports `import`/`require` conditions — registry package.json (links above).
- WebLLM Worker/ServiceWorker engines exist (`CreateWebWorkerMLCEngine`, `WebWorkerMLCEngineHandler`) — [README v0.2.87](https://raw.githubusercontent.com/mlc-ai/web-llm/v0.2.87/README.md)

### Inferences
- Bridge should be ESM-only, depend on `@mlc-ai/web-llm` only as a type-level/peer dependency via a minimal `Engine` interface (so Worker engines and stubs both fit), and split per-format parsers and per-SDK adapters into subpath exports.

### Gaps
- Vite/webpack/esbuild behavior with WebLLM not tested.
