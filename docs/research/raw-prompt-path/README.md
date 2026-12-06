# WebLLM's raw-prompt path runs the official chat template token for token, so the bridge should render prompts itself

**As of December 2026, WebLLM 0.2.89's raw-prompt path sends the model exactly the tokens that its official chat template and tokenizer produce.** A spike ran four models in Chrome 158 on an Apple-silicon Mac: Qwen3 1.7B, Qwen3.5 2B, SmolLM3 3B and Ministral 3 3B. For all four, WebLLM's tokens matched the official tokenizer's on every prompt. Every special token stayed one id, and WebLLM added no BOS.

The chat path is the one that strays: for SmolLM3 and Ministral it sent a different number of tokens for the same conversation. This report answers three questions. Does the raw-prompt path tokenize exactly? Do stop strings work on it? Does the chat path change the prompt? It then gives the streaming facts a WebLLM engine with raw prompts needs. The raw results are in [results.json](results.json), and each claim is checked in [the fact-check](fact-check-raw-prompt-path.md). **The bridge should render each official template itself and send it through `engine.completions.create({ prompt })`.**

## The spike compared WebLLM with each model's official template and tokenizer

The official side runs in Node. [`render.mjs`](../../../spikes/raw-prompt/render.mjs) renders two conversations per model with the official chat template, pinned to a Hugging Face commit. It then tokenizes them with the same commit's `tokenizer.json`. The `tools` conversation offers a `get_weather` tool and asks for the weather in Paris. The `plain` conversation has a system message and asks "What is 2 + 2?". Thinking is off, and templates that print today's date get a fixed one. As a check, Qwen3's `tools` prompt comes to 169 tokens, the count the CPU-engine spike recorded for Qwen3 0.6B, which uses the same tokenizer and template.

The WebLLM side is a Vite page, [`src/main.js`](../../../spikes/raw-prompt/src/main.js), with WebLLM 0.2.89 and each model's weights pinned to an MLC commit. For each model it does five things. First, it tokenizes both prompts with `engine.tokenize()` and compares the ids. That call uses the same `tokenizer.encode` as the raw-prompt path. Second, it generates from the raw-prompt path three times: `tools` with no stop string, `tools` with `stop: ["</tool_call>"]`, and `plain`. Third, it runs the chat path on the `plain` messages. Fourth, it streams `tools` with usage on. Fifth, it ends two streams early.

All runs used temperature 0 and a 64-token cap. First loads, including the downloads, took 35 to 55 seconds per model. The streaming runs decoded at 21.5 to 44.7 tokens per second.

## The raw-prompt path keeps every special token whole and adds no BOS

**WebLLM's ids matched the official tokenizer's ids on all eight prompts, and every special string was one id.** Each cell below reads WebLLM's count = the official count. The two id lists were identical, not only equal in length. On every raw-prompt run, WebLLM's `usage.prompt_tokens` equalled the official count, so WebLLM prefilled exactly the rendered prompt.

| Model | `tools` prompt | `plain` prompt | Example special tokens |
|---|---|---|---|
| Qwen3 1.7B | 169 = 169 | 37 = 37 | `<tool_call>` 151657, `<\|im_end\|>` 151645 |
| Qwen3.5 2B | 288 = 288 | 37 = 37 | `<tool_call>` 248058, `<\|im_end\|>` 248046 |
| SmolLM3 3B | 223 = 223 | 71 = 71 | `<tool_call>` 128015, `<\|im_end\|>` 128012 |
| Ministral 3 3B | 622 = 622 | 25 = 25 | `<s>` 1, `[INST]` 3, `[AVAILABLE_TOOLS]` 5 |

For the three ChatML-style models, the spike checked `<|im_start|>`, `<|im_end|>`, `<tool_call>`, `</tool_call>`, `<think>` and `</think>`. For Ministral it checked nine strings, from `<s>` and `[INST]` to `[AVAILABLE_TOOLS]` and `[SYSTEM_PROMPT]`, with their closing forms.

Ministral is the BOS test, because its template writes `<s>` itself. Its `mlc-chat-config.json` also gives the chat path a `system_prefix_token_ids` of `[1]`. WebLLM reads that prefix only for chat input (`getInputData` in WebLLM's source), so the raw-prompt path skips it. The prompt therefore carried exactly one `<s>`, and all 622 official tokens went in.

## Stop strings end raw-prompt generation where asked

**On the raw-prompt path, a `stop` string ends generation at that string and leaves it out of the text.** With `stop: ["</tool_call>"]`, Qwen3, Qwen3.5 and SmolLM3 each wrote their call and stopped before the closing tag. Each reported `finish_reason` "stop", one token sooner than without the stop string. Without a stop string, the same three models wrote the closing tag and ended with "stop" on their end-of-turn token, which stayed out of the text. The chat path ran no stop string, so the spike did not compare the two paths here.

The calls themselves were in each family's format. Qwen3 and SmolLM3 wrote a hermes-json call with `{"city": "Paris"}`, and Qwen3.5 wrote a qwen-xml call with `<parameter=city>`. Ministral answered in prose instead and ran to the 64-token cap, so its run tested no call and no stop string. Its 622-token prompt matched the official one, so the prose answer was the model's choice.

Qwen3.5 2B also tests mismatched stop tokens. Its MLC conversation template lists `stop_token_ids` 151643 and 151645, which are Qwen2 ids, while Qwen3.5's `<|im_end|>` is 248046. Raw-prompt generation still ended cleanly with "stop" after 26 tokens. The template also lists `<|im_end|>` as a stop string, so a string match is the likely cause. The spike recorded only the finish reason, though, so which rule fired is unverified.

## The chat path sends a different prompt for two of the four models

**On the `plain` conversation, the chat path's prompt length differed from the official template's for SmolLM3 and Ministral.** SmolLM3's chat path sent 59 tokens against the official 71, and Ministral's sent 28 against 25. Qwen3 and Qwen3.5 matched at 37. SmolLM3's official template adds a metadata block with the knowledge cutoff, the date and the reasoning mode. The likely cause is that the MLC conversation template leaves that block out. The spike did not capture the chat path's prompt text to confirm it.

The chat path also returned an empty thinking block, `<think>\n\n</think>\n\n`, inside the message text for the three ChatML-style models, before the answer "4". The raw-prompt path returned only "4". The prompts differ, but the answers did not suffer: all four models answered "4" on both paths.

## Streaming, interrupt and early break work on the raw-prompt path

**The raw-prompt path streams the way an engine adapter needs, so it requires no special cases.** The spike found three behaviours on all four models:

1. **Usage while streaming.** With `stream_options: { include_usage: true }`, the last chunk carried `usage`. That included `prompt_tokens`, `completion_tokens` and an `extra` block with prefill and decode speed and time to first token.
2. **`interruptGenerate()`.** Called after the second chunk, it let one more chunk arrive with `finish_reason` "abort" and threw no error.
3. **Early break.** Leaving the loop with `break` after the second chunk threw no error.

After both the interrupt and the early break, the next raw-prompt call worked and reported the full prompt length. This suggests WebLLM reset its cache rather than throwing `TextCompletionExpectsKVEmptyError`.

## Constraints, Llama templates and sampled ids remain untested

The spike ran one machine, one browser and four models, once each. No run used `response_format`, `grammar` or `structural_tag`, so `usage.extra` carries no grammar timings and constraints on the raw-prompt path are untested. No Llama-family model ran, so Ministral is the only template that writes its own BOS. Finally, the spike recorded each reply's first 20 ids by tokenizing the reply text again, not by capturing the sampled ids. Those ids cannot show whether a sampled token ever split a special string.

## The bridge should switch to the raw-prompt path

**The bridge should render each family's official chat template itself and send it through `completions.create({ prompt })`.** On all four models, the raw-prompt path matched the official tokens, added no BOS, and streamed with usage, interrupt and early break working. On the three models that wrote a call, it also honoured the stop string. The chat path changed the prompt for two of the four.

The template tests can therefore compare rendered prompts as text with the pinned official templates. The WebLLM engine can then turn on raw prompts. The first raw-prompt work should test constraints on this path and add a Llama-family template, the two gaps this spike left.
