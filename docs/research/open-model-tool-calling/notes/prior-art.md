# Prior art: per-model tool-call formats

Read 2026-12-05. Most reads went through a summarising fetch tool, not a raw file read, so "Not verified" is long. Licences are from general knowledge unless a source is cited; confirm each in the repo's LICENSE before copying code.

## 1. llama.cpp (`common/chat.cpp`, minja)

- `common/chat.cpp` on master (no tag recorded; read 2026-12-05) names formats such as Content-only, `peg-simple`, `peg-native`, `peg-gemma4`, `peg-minimax-m3`. Source: https://raw.githubusercontent.com/ggml-org/llama.cpp/master/common/chat.cpp
- Detection: `common_chat_template_detect_params_init()` matches substrings in the template source; first match wins and calls a dedicated per-family init (apertus, ministral_3, gpt_oss, kimi_k2, lfm2, deepseek_v3_2, gemma4, minicpm5, qwen3_coder and others). If none matches, a "differential autoparser" (`analyze_template`, `peg_generator::generate_parser`) infers the format from the template. Same source.
- `tool_choice`: `common_chat_tool_choice_parse_oaicompat()` handles `auto`, `none`, `required`, a named `function` object (forces required plus one allowed tool) and `allowed_tools`. Same source.
- Grammar: session copies `grammar_lazy` and `grammar_triggers` from the applied result; a grammar passed together with tools is an error. How triggers are built is not in this file. Same source.
- Thinking: `reasoning_format` takes `none`, `auto`, `deepseek`, `deepseek-legacy`; `enable_thinking` is passed to the template. Same source.
- Docs: llama-server needs `--jinja`; an unrecognised template falls back to a "Generic" handler that costs more tokens; native formats listed include Llama 3.x, Functionary, Hermes 2/3 and Qwen 2.5, Mistral Nemo, Firefunction v2, Command R7B, DeepSeek R1, GPT-OSS. Parallel calls are off unless `parallel_tool_calls: true`. Source: https://raw.githubusercontent.com/ggml-org/llama.cpp/master/docs/function-calling.md
- Licence: llama.cpp is MIT (general knowledge, not read). minja: I could not confirm where it lives now or its licence (see Not verified).

## 2. vLLM tool parsers

- Docs list `--tool-call-parser` values: `hermes` (Hermes 2/3, Qwen2.5, QwQ), `mistral`, `llama3_json`, `llama4_pythonic`, `pythonic` (Llama 3.2 1B/3B, ToolACE), `granite`, `granite4`, `granite-20b-fc`, `internlm`, `xlam`, `deepseek_v3`, `deepseek_v31`, `openai` (gpt-oss), `kimi_k2`, `glm45`, `glm47`, `functiongemma` (270M), `qwen3_xml` (Qwen3-Coder), `qwen4`, `olmo3`, and more. Custom parsers via `--tool-parser-plugin`. Source: https://docs.vllm.ai/en/latest/features/tool_calling/
- A search summary says the phi4mini parser is registered as `phi4_mini_json` and that the package moved to `vllm.tool_parsers` by v0.13. Secondary: https://docs.vllm.ai/en/v0.13.0/api/vllm/tool_parsers/
- `tool_choice=required` and named functions use structured outputs (guided decoding); for `auto`, structural-tag constraints apply only to tools with `strict: true` or a raised `--tool-strict-level`. Source: the latest tool-calling docs above.
- Streaming: plugin parsers implement `extract_tool_calls_streaming(previous, current, delta text and ids)`. Same source.
- Reasoning parsers pair with tool parsers by name (qwen3, qwen4, step3p5, and others). Same source.
- Licence: Apache-2.0 (general knowledge). A vLLM RFC says only xgrammar supports `structural_tag`: https://github.com/vllm-project/vllm/issues/32142 (from search summary).

## 3. SGLang

- Parsers via `--tool-call-parser`: `llama3`, `mistral`, `pythonic`, `qwen`, `qwen3_coder`, `deepseekv3/v31/v32`, `kimi_k2`, `glm`, `gpt-oss`, `granite_toolcall_parser`, `step3`, `minicpm5` and others. `required` and named `tool_choice` are built on EBNF grammar, fully supported with the default xgrammar backend. Source: https://docs.sglang.io/advanced_features/tool_parser.html
- That page does not mention `structural_tag`. Licence Apache-2.0 (general knowledge).

## 4. xgrammar `structural_tag`

- A structural tag has `begin`, a JSON schema and `end`; a `triggered_tags` format lets output run free until a trigger string appears, then dispatches to the matching tag and releases the constraint at the end tag. A trigger must be a prefix of a begin tag and must not be a prefix of another trigger. Function calling typically uses trigger `<function=`. `token_triggered_tags` exists for token-level dispatch. The old `Grammar.from_structural_tag(tags, triggers)` is deprecated. Requests use `"type": "structural_tag"` as response format. Source: search summaries of https://xgrammar.mlc.ai/docs/tutorials/structural_tag.html and https://xgrammar.mlc.ai/docs/_modules/xgrammar/structural_tag.html (direct fetches of these pages returned 404, so secondary).
- xgrammar's docs say structural tags cover tool calling for common model families; recent PRs add DeepSeek V4.1, MiMo-V2.6 and Gemma 4 formats (https://github.com/mlc-ai/xgrammar/pull/885, /916, /923; titles only).
- mlc-llm (not web-llm) merged structural-tag support: https://github.com/mlc-ai/mlc-llm/pull/3187 and https://github.com/mlc-ai/mlc-llm/pull/3190.
- web-llm issue #707 lists "integrate XGrammar structural tag and enable reliable tool use with small models" as a roadmap task, not a merged change: https://github.com/mlc-ai/web-llm/issues/707. The web-llm README calls `tools` and `tool_choice` "WIP / preliminary support" and does not mention structural tags: https://github.com/mlc-ai/web-llm/blob/main/README.md
- xgrammar's docs sidebar shows a "JavaScript API" page at version 0.2.5 (search summary). Whether the JS/WASM build exposes structural tags is unknown.
- Licence: Apache-2.0 (general knowledge).

## 5. Ollama

- Parsers (Go) in `model/parsers/parsers.go`: one `Parser` interface with `Init(tools, prefill, think)`, streaming `Add`, `PreservedTokens`, `ThinkingClose`, `HasToolSupport`, `HasThinkingSupport`. Names include qwen3, qwen3-coder, qwen3.5, qwen3-vl, gemma4, functiongemma, lfm2, nemotron-3-nano, olmo3, glm-4.7, ministral, cogito, deepseek3, harmony, passthrough. Source: https://raw.githubusercontent.com/ollama/ollama/main/model/parsers/parsers.go (main, read 2026-12-05).
- Older design: `tools.NewParser` derived the tool-call prefix and field names from the template's `ToolCalls` node (v0.9.0 mirror), and tool support meant a `{{ .Tools }}` node in the template. Newer built-in Go renderers (`model/renderers`) replace templates for some models, e.g. qwen3-coder. Sources: https://docs.ollama.com/template, https://cdn.jsdelivr.net/gh/ollama/ollama@0.9.0/tools/tools.go, mirror of `model/renderers/qwen3coder_test.go` (secondary).
- Licence: MIT (general knowledge).

## 6. `@huggingface/jinja` and Transformers.js

- `@huggingface/jinja` 0.5.13 is MIT, "a minimalistic JavaScript implementation of the Jinja templating engine" for ML chat templates, used by Transformers.js `apply_chat_template`. Sources: https://github.com/huggingface/huggingface.js/blob/main/packages/jinja/package.json and its README. The README does not list the supported subset or limitations.
- Python `apply_chat_template(..., tools=...)` accepts JSON schema dicts or functions: https://huggingface.co/docs/transformers/chat_extras (summary). I did not confirm Transformers.js's `tools` option or that jinja renders Qwen3, Llama 3.1 and Mistral tool templates correctly; test it.

## 7. JS/TS libraries for browser models

- `@browser-ai/web-llm` (formerly `@built-in-ai/web-llm`), AI SDK provider on the WebLLM engine. Docs claim "function calling with JSON format", multi-step `streamText`, `ToolLoopAgent`, v7 `toolApproval`, and advise reasoning models such as Qwen3. README gives only a copyright line (2025, Jakob Hoeg Mørk); licence not read. Sources: https://www.built-in-ai.dev/docs/ai-sdk-v7/web-llm, https://cdn.jsdelivr.net/npm/@browser-ai/web-llm@2.1.7/README.md. How it parses tool calls, and whether it works beyond Hermes-style models, is unverified.
- LangChain.js `ChatWebLLM`, Chrome built-in AI and tool-call parser npm packages: not researched.

## 8. BFCL

- BFCL V4 leaderboard, last updated 2026-04-12, evaluated at commit f7cf735, `bfcl-eval==2025.12.17`. FC mode is native tool calling; Prompt mode uses plain text generation. Overall accuracy is the unweighted average of sub-categories. Format-sensitivity tests apply only to prompt models. Source: https://gorilla.cs.berkeley.edu/leaderboard.html (table not in the fetched text).
- V4 adds web search (100 questions), memory (key-value, vector, recursive summary) and format sensitivity (XML-tag wrapper, plain text vs Markdown prompts). Secondary: https://gorilla.cs.berkeley.edu/blogs/15_bfcl_v4_web_search.html, `/16_bfcl_v4_memory.html`, `/17_bfcl_v4_prompt_variation.html`. Epoch AI rates the benchmark "Flawed" (agentic 40% of score): https://epoch.ai/benchmarks/berkeley-function-calling-leaderboard/review
- No scores for models of 4B or less were read.

## What to borrow

1. Per-family handler registry (vLLM, Ollama): one small object per format with `render`, streaming `parse`, `triggers` and a `supportsThinking` flag. Pure design; no code needed, so licence is moot. A plugin point like vLLM's gives users custom parsers.
2. Streaming parser contract from Ollama: `Add(text) -> {content, thinking, toolCalls}` with partial-tag overlap holdback, so a half-written `<tool_call` is not leaked as content. Port the idea, not the Go code (MIT, compatible if attributed).
3. Detect format from template source by substring (llama.cpp), with a fixed first-match order and a Generic JSON fallback. Idea only; llama.cpp is MIT, so copying short heuristics with attribution is compatible.
4. Constrain only after a trigger (llama.cpp lazy grammar, xgrammar `triggered_tags`): free text until the opener, then schema-constrained arguments. Gate this on whether web-xgrammar exposes structural tags; otherwise parse-only plus a repair retry.
5. Use `required` and named `tool_choice` as the cases that get hard constraints (vLLM, SGLang), and `auto` as best-effort unless the tool is `strict`.
6. Reasoning extraction as a separate parser stage before tool parsing (vLLM, llama.cpp).
7. Render with `@huggingface/jinja` (MIT) and keep a golden-test corpus comparing its output to Python `transformers` for each supported model.
8. Evaluate with BFCL-style categories (simple, multiple, parallel, irrelevance) in both native and prompt mode, plus format-sensitivity variants.

Licence: MIT, Apache-2.0 and BSD sources are compatible with an MIT library when attribution and notices are kept. Apache-2.0 code adds a NOTICE obligation; copy ideas, not code, where possible.

## Not verified

- Where llama.cpp's minja now lives (vendored or separate) and its licence.
- How llama.cpp builds lazy-grammar triggers (the fetch did not show it); the exact tag or commit read.
- Whether web-xgrammar (the JS/WASM build) exposes structural tags, and which xgrammar version added them.
- vLLM streaming parser internals and file-level source; phi4mini's registered name at a pinned tag.
- Whether `@huggingface/jinja` renders Qwen3, Llama 3.1 and Mistral tool templates correctly; whether Transformers.js supports `tools`.
- `@browser-ai/web-llm` parsing method and licence; LangChain.js ChatWebLLM; Chrome built-in AI; npm tool-call parser packages.
- Any BFCL scores for models of 4B or less; the leaderboard table was not in the fetched text.
- Ollama's current template-detection code (only a v0.9.0 mirror and the parser registry were read).
- Licences throughout are from general knowledge, not read from LICENSE files.
