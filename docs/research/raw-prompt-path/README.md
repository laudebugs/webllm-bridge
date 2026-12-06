# WebLLM's raw-prompt path runs the official chat template token for token, so the bridge should render prompts itself

**As of December 2026, WebLLM 0.2.89's raw-prompt path sends the model exactly the tokens its official chat template and tokenizer produce.** That result decides plan D3. The bridge can render each family's official template and send it through `engine.completions.create({ prompt })`, instead of fitting tools into the chat path's own prompt format. S2 ran four models on an Apple-silicon Mac in Chrome 158: Qwen3 1.7B, Qwen3.5 2B, SmolLM3 3B and Ministral 3 3B. For all four, WebLLM's tokens matched the official tokenizer's on every prompt, with every special token kept as one id and no BOS added. Stop strings ended generation where asked. Paradoxically, the chat path is the one that strays from the official prompt: for SmolLM3 and Ministral it sent a different number of tokens for the same conversation. This report gives the method, the three answers, the facts the adapter needs, and what S2 did not test. The raw results are in [results.json](results.json), and each claim is checked in [the fact-check](fact-check-raw-prompt-path.md).

## The spike compared WebLLM against each model's official template and tokenizer

The reference side runs in Node. [`render.mjs`](../../../spikes/raw-prompt/render.mjs) renders two conversations per model with the model's official chat template, pinned to a Hugging Face commit, and tokenizes them with the same commit's `tokenizer.json`. The `tools` conversation offers a `get_weather` tool and asks for the weather in Paris. The `plain` conversation has a system message and asks "What is 2 + 2?". Thinking is off, and templates that print today's date get a fixed one. As a check on the rendering, Qwen3's `tools` prompt comes to 169 tokens, the count the CPU-engine spike recorded with Transformers.js.

The browser side is a Vite page, [`src/main.js`](../../../spikes/raw-prompt/src/main.js), with WebLLM 0.2.89 and each model's weights pinned to an MLC commit. For each model it does six things. First, it tokenizes both prompts with `engine.tokenize()`, which calls the same `tokenizer.encode` that the raw path uses, and compares the ids. Second, it runs the raw path three times: the `tools` prompt with no stop string, the same prompt with `stop: ["</tool_call>"]`, and the `plain` prompt. Third, it runs the chat path on the `plain` messages. Fourth, it streams the `tools` prompt with `include_usage`. Finally, it calls `interruptGenerate()` in one stream and leaves another with `break`, each after two chunks. Decoding used temperature 0 and a 64-token cap.

## The raw path keeps every special token whole and adds no BOS

**WebLLM's tokens matched the reference on all eight prompts, and every special string was one id.** The table gives each prompt's token count. The count WebLLM reported as `usage.prompt_tokens` on the raw path equalled the reference count every time, so WebLLM prefilled exactly the rendered prompt.

| Model | `tools` prompt | `plain` prompt | Example special tokens |
|---|---|---|---|
| Qwen3 1.7B | 169 = 169 | 37 = 37 | `<tool_call>` 151657, `<\|im_end\|>` 151645 |
| Qwen3.5 2B | 288 = 288 | 37 = 37 | `<tool_call>` 248058, `<\|im_end\|>` 248046 |
| SmolLM3 3B | 223 = 223 | 71 = 71 | `<tool_call>` 128015, `<\|im_end\|>` 128012 |
| Ministral 3 3B | 622 = 622 | 25 = 25 | `<s>` 1, `[INST]` 3, `[AVAILABLE_TOOLS]` 5 |

Each cell reads WebLLM's ids = the official tokenizer's ids, and the two lists were identical, not only equal in length. The checked special strings were `<|im_start|>`, `<|im_end|>`, `<tool_call>`, `</tool_call>`, `<think>` and `</think>` for the three ChatML-style models. For Ministral they were `<s>`, `</s>`, `[INST]`, `[/INST]`, `[TOOL_CALLS]`, `[AVAILABLE_TOOLS]`, `[/AVAILABLE_TOOLS]`, `[SYSTEM_PROMPT]` and `[/SYSTEM_PROMPT]`.

Ministral is the BOS test. Its template writes `<s>` itself, and its `mlc-chat-config.json` gives the chat path a `system_prefix_token_ids` of `[1]`. The raw path skips that prefix, as WebLLM's source shows (`getInputData`, which reads `system_prefix_token_ids` only for chat input). The prompt therefore carried exactly one `<s>`, and 622 tokens went in, as the reference counted.

## Stop strings end generation where the chat path would

**A `stop` string ends generation at that string and leaves it out of the text.** With `stop: ["</tool_call>"]`, Qwen3, Qwen3.5 and SmolLM3 each wrote their call and stopped before the closing tag, with `finish_reason` "stop" and one token fewer than without the stop string. Without a stop string, the same three models wrote the closing tag and ended with "stop" on their end-of-turn token, and `<|im_end|>` stayed out of the text. Qwen3 and SmolLM3 wrote a hermes-json call with `{"city": "Paris"}`, and Qwen3.5 wrote its qwen-xml call with `<parameter=city>`. Ministral answered the weather question in prose and ran to the 64-token cap, so its run tested no call and no stop string. That reply is the model's choice, since the 622-token prompt matched the reference.

Qwen3.5 2B is the stop-token case the todo named. Its MLC conversation template lists `stop_token_ids` 151643 and 151645, which are Qwen2 ids, while Qwen3.5's `<|im_end|>` is 248046. Raw generation still ended cleanly after 26 tokens with "stop", and the chat path's short answer also ended with "stop". The template also lists `<|im_end|>` as a stop string, so a string match is the likely cause. S2 recorded only the finish reason, though, so which rule fired is unverified.

## The chat path sends a different prompt for two of the four models

**On the same `plain` conversation, the chat path's prompt differed in length from the official template for SmolLM3 and Ministral.** SmolLM3's chat path sent 59 tokens against the template's 71, and Ministral's sent 28 against 25. Qwen3 and Qwen3.5 matched at 37. SmolLM3's official template adds a metadata block with the knowledge cutoff, the date and the reasoning mode, and the likely cause is that the MLC conversation template leaves that block out. S2 did not capture the chat path's prompt text to confirm it. The chat path also returned the empty thinking block, `<think>\n\n</think>\n\n`, inside the message text for the three ChatML-style models, before the answer "4". The raw path returned only "4". All four models gave the same answer on both paths, so S2 shows the prompts differ, not that the answers suffer.

## Streaming, interrupt and early return behave as an adapter needs

The raw path streams the way the chat path does, so the adapter can use it for streaming without special cases. S2 found three behaviours on all four models:

1. **Usage in streaming.** With `stream_options: { include_usage: true }`, the last chunk carried `usage` with `prompt_tokens`, `completion_tokens` and an `extra` block of timings: prefill and decode tokens per second, and time to first token.
2. **`interruptGenerate()`.** Called after the second chunk, it let one more chunk arrive with `finish_reason` "abort" and threw no error.
3. **Early `break`.** Leaving the loop after the second chunk threw no error.

After both the interrupt and the early `break`, the next raw call worked and reported the full prompt length. WebLLM therefore reset its cache instead of throwing `TextCompletionExpectsKVEmptyError`. Decode ran at 21.5 to 44.7 tokens per second, and first loads, which included the downloads, took 35 to 55 seconds per model.

## What S2 did not test

S2 ran one machine, one browser and four models, once each. The "first 20 ids" in the results re-tokenize each reply's text rather than recording the sampled ids. These re-tokenized ids show that each call started with its single `<tool_call>` token, but they cannot prove that a sampled token never split. Constraints were out of scope: no run used `response_format`, `grammar` or `structural_tag` on the raw path. Llama-family templates were also out of scope, so Ministral is the only template here that writes its own BOS.

## D3 should switch to the raw-prompt path

**The bridge should render each family's official chat template itself and send it through `completions.create({ prompt })`.** The raw path matched the official tokens for all four families, added no BOS, honoured stop strings, and streamed with usage, interrupt and early return working. The chat path changed the prompt for two of the four. B3 can therefore test rendered prompts as text against the pinned official templates, and the WebLLM engine adapter can turn on `rawPrompt` once a follow-up adds the raw path. The first raw-path work should check constraints on this path and add a Llama-family template, the two gaps S2 left.
