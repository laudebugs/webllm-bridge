# Fact-check: raw-prompt-path

Date: 2026-12-06 · Scope: every factual claim in [README.md](README.md), checked against [results.json](results.json), the spike's code, WebLLM 0.2.89's `lib/index.js` and the pinned Hugging Face files · Legend: ✅ confirmed · ✏️ corrected · ⚠️ unverified · n/a not a factual claim

- **Totals:** 21 rows: 15 ✅ confirmed, 5 ✏️ corrected, 1 ⚠️ unverified, 0 not factual claims.

| # | Claim | Verdict | Source and reason |
|---|---|---|---|
| S2-1 | The run used Chrome 158 on an Apple GPU (Metal 3) with WebLLM 0.2.89 | ✅ | results.json `environment`: user agent `Chrome/158.0.0.0`, GPU vendor `apple`, architecture `metal-3` |
| S2-2 | WebLLM's ids equalled the official tokenizer's ids on all eight prompts | ✅ | results.json `tokenize.tools` and `tokenize.plain`: `identical: true`, `difference: null` for all four models |
| S2-3 | The prompt lengths are 169/37, 288/37, 223/71 and 622/25 tokens | ✅ | results.json `webllmLength` and `referenceLength` per model |
| S2-4 | Every checked special string is one id, with the ids in the table | ✅ | results.json `tokenize.specials`: `webllm` equals `reference`, one id each; e.g. Qwen3 `<tool_call>` [151657], Qwen3.5 [248058], SmolLM3 [128015], Ministral `<s>` [1], `[INST]` [3], `[AVAILABLE_TOOLS]` [5] |
| S2-5 | Raw `usage.prompt_tokens` equalled the reference count every time | ✅ | results.json `raw.*.usage.prompt_tokens`: 169, 288, 223, 622 for `tools`; 37, 37, 71, 25 for `plain` |
| S2-6 | `engine.tokenize()` calls the same `tokenizer.encode` the raw path uses | ✅ | WebLLM 0.2.89 `lib/index.js`: `tokenize` returns `getTokenizer(...).encode(text)`; `getInputData` encodes the prompt from `getPromptArrayTextCompletion()`, which returns `[this.prompt]` |
| S2-7 | The raw path skips `system_prefix_token_ids`; the chat path adds it | ✅ | WebLLM 0.2.89 `lib/index.js` `getInputData`: the prefix is read only in the conversation-style branch |
| S2-8 | Ministral's MLC config sets `system_prefix_token_ids` to [1] | ✅ | `mlc-ai/Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC` `mlc-chat-config.json`, `conv_template.system_prefix_token_ids` |
| S2-9 | With `stop: ["</tool_call>"]` three models stopped before the tag, one token fewer | ✅ | results.json `raw.toolsStopAtCloseTag`: text ends before `</tool_call>`, completion tokens 19, 25, 19 against 20, 26, 20 without the stop string |
| S2-10 | Ministral answered in prose and reached the 64-token cap | ✅ | results.json Ministral `raw.toolsNatural`: `finishReason` "length", 64 completion tokens |
| S2-11 | Qwen3.5's MLC conversation template lists stop ids 151643 and 151645 and stop string `<\|im_end\|>`; its `<\|im_end\|>` is 248046 | ✅ | `mlc-ai/Qwen3.5-2B-q4f16_1-MLC` `mlc-chat-config.json` `conv_template`; results.json Qwen3.5 specials `<\|im_end\|>` [248046] |
| S2-12 | Which rule ended Qwen3.5's generation | ⚠️ | S2 recorded only `finish_reason` "stop"; the report calls the stop string the likely cause |
| S2-13 | The chat path sent 59 tokens for SmolLM3 and 28 for Ministral, against 71 and 25 | ✅ | results.json `chat.plain.usage.prompt_tokens` against `tokenize.plain.referenceLength` |
| S2-14 | First draft: SmolLM3's difference comes from the missing metadata block | ✏️ | Inferred, not measured: S2 did not capture the chat prompt. Corrected to "the likely cause" |
| S2-15 | First draft: Qwen3.5 ended after 26 tokens "on the raw and chat paths alike" | ✏️ | The chat run used the `plain` prompt, not the 26-token call. Corrected to say the chat path's short answer also ended with "stop" |
| S2-16 | Streaming usage, interrupt and early-break behaviour, and the speed and load ranges | ✅ | results.json `streaming.usage` (with `extra`), `interrupt` (3 chunks, 1 after, "abort", `next.ok` true), `earlyReturn` (`next.ok` true, full prompt tokens); streaming decode 21.5 to 44.7 tokens/s; loads 34.9 to 54.8 s |
| S2-17 | First draft: "Decode ran at 21.5 to 44.7 tokens per second" for the whole spike | ✏️ | The range holds for the streaming runs only; non-streaming runs in results.json range from 6.4 to 50 tokens/s. Corrected to "The streaming runs decoded at…" |
| S2-18 | First draft heading: "Stop strings end generation where the chat path would" | ✏️ | The chat path ran no stop string and no tool prompt. Corrected to "Stop strings end raw-prompt generation where asked", with a sentence saying the paths were not compared here |
| S2-19 | First draft: the re-tokenized first ids "show that each call started with its single `<tool_call>` token" | ✏️ | Circular: re-tokenizing a string always yields one id for a special token. Removed; the limits section says re-tokenized ids cannot show a split |
| S2-20 | Qwen3's 169-token count matches the CPU-engine spike, which measured Qwen3 0.6B with the same tokenizer and template | ✅ | docs/research/cpu-real-model-tests/README.md and spikes/cpu-engine results (qwen3-0.6b `call`, 169 prompt tokens); Qwen3 0.6B and 1.7B share the Qwen3 tokenizer and chat template |
| S2-21 | All four models answered "4" on both paths | ✅ | results.json `raw.plain.text` "4" for all four; `chat.plain.text` ends in "4" after the thinking block for three, "4" for Ministral |
