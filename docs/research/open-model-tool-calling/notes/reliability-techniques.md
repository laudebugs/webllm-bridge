# Reliability techniques for tool calling on small (<= ~4B) open-weight models

Research date: 2026-12-05. Method: web search plus abstract/HTML fetches. Several 2026 arXiv PDFs returned undecodable binary, so for those only the abstract was read (not the method sections or tables). Anything marked "abstract only" is therefore not a full-paper check. Many 2026 sources are preprints or workshop posters, not peer reviewed.

## Native-format vs generic JSON envelope vs pythonic calls

### Takeaway
I found no controlled head-to-head of native chat-template format vs generic JSON vs pythonic calls on <=4B models. The nearest evidence: tool-schema naming that matches pretraining helps small models (PA-Tool), BFCL separates FC and Prompt modes, and small models fine-tuned for one format (FunctionGemma) do well only when used in that format.

### Cited Findings
- PA-Tool (training-free) rewrites tool names/components to patterns the model already knows ("peakedness"); on MetaTool and RoTBench it improves accuracy up to 17% and cuts schema-misalignment errors (invented tool names) by 80%. Abstract only; the paper names Qwen2.5 and Llama 3.x as models but I did not read the tables. — [arXiv 2510.07248](https://arxiv.org/abs/2510.07248)
- BFCL V4 reports two modes, Function Calling (FC) and Prompt; leaderboard page last updated 2026-04-12, eval commit f7cf735, package bfcl-eval==2025.12.17. The scores table did not render in my fetch, so I have no per-model leaderboard figures. — [BFCL](https://gorilla.cs.berkeley.edu/leaderboard.html)
- FunctionGemma (Gemma 3 270M) uses a different chat format from Gemma 3, and requires a system instruction in the `developer` role with the function definitions as JSON schema, or the model will not use the functions. — [HF model card](https://huggingface.co/google/functiongemma-270m-it)
- Qwen3's card recommends Qwen-Agent, which "encapsulates tool-calling templates and tool-calling parsers" (i.e. the native template/parser is the intended path). — [Qwen3-4B card](https://huggingface.co/Qwen/Qwen3-4B)
- "Small Reasoning Models are Instruction Followers in Function Calling" (IFFC) claims LLMs call functions more accurately in an ordinary instruction-following user/assistant context than in a dedicated tool-calling setting, and beats native (NFC) and prompt-based (PFC) baselines, largest gain for reasoning models. Abstract only. — [arXiv 2608.22472](https://arxiv.org/abs/2608.22472)

### Inferences
- Match each model's own template and parser where one exists; for a generic envelope, name tools/params with common, pretraining-like names.
- IFFC suggests a second path worth testing: present the tool decision as a plain instruction task (e.g. "which function, with what args?") rather than relying on the tool-calling template. Unverified for our models.

### Gaps
- No primary-source numbers for pythonic vs JSON vs native on <=4B models. I did not reach Gorilla, ToolACE, xLAM/APIGen, Hammer or NexusRaven papers, nor the Phi/LFM2/Qwen tech-report tool-call sections.
- BFCL leaderboard scores for small models were not readable; treat any figure from elsewhere as secondary.

## Constrained / grammar-guided decoding

### Takeaway
Hard schema constraints guarantee parseability but do not reliably improve correctness, and for sub-3B models can hurt it. Constraining the tool name/grammar mostly repairs unreadable output. Constraint hurts most when it removes the "no tool" option or forces answer-before-reasoning.

### Cited Findings
- "Let Me Speak Freely?" (Tam et al., EMNLP Industry 2024): models were gpt-3.5-turbo, claude-3-haiku, gemini-1.5-flash, LLaMA-3-8B, Gemma-2-9B (Mistral-7B and GPT-4o-mini in App. D). Reasoning tasks: GSM8K, Last Letter, Shuffled Objects; classification: DDXPlus, MultiFin, Sports, NI Task 280. Table 9 (format-restricting JSON vs NL): LLaMA-3-8B Last Letter 70.1 -> 28.0, GSM8K 74.7 -> 48.9; Claude-3-Haiku GSM8K 86.5 -> 23.4. Table 10: JSON often helps classification (LLaMA-3-8B DDXPlus 12.0 -> 23.4) but not always (Task 280 65.3 -> 39.5). Sec 4.1: 100% of GPT-3.5 JSON-mode outputs put "answer" before "reason". Sec 5.3/Table 3: parse errors do not explain the gaps. Table 2 (GPT-4o-mini): GSM8K NL 94.57, JSON-Schema 91.71. Models are 8B+, not <=4B. — [arXiv 2408.02442v3](https://arxiv.org/html/2408.02442v3)
- "The Constraint Tax" (Ray, 2026-05-20, abstract only): Qwen2.5-0.5B/1.5B and SmolLM2-1.7B, ~15,000 generations. Hard answer-only schema decoding raised validity 61.5% -> 100% but lowered answer accuracy 19.7% -> 11.0%; wrong-but-valid outputs 49.5% -> 88.9%. Calendar tool-call task, Qwen2.5-1.5B: 91.5% executable accuracy with prompt-only JSON vs 48.0% under hard tool-call schema, both 100% schema-valid. Recommends "reason free, constrain late". — [arXiv 2605.26128](https://arxiv.org/abs/2605.26128)
- "Repair, Not Improvement" (Lee, 2026, abstract only): models 0.6B-4B, English and Korean. Grammar over tool names + stopping reduces abstention (no-tool) accuracy in 4 of 6 cells, improves none; worst cost 29.5 points. Of 698 abstentions the restriction repaired, 545 had no readable answer; on items needing a tool the contrast is positive throughout. — [arXiv 2608.13959](https://arxiv.org/abs/2608.13959)
- xgrammar structural tags: a trigger-based mode allows free output until a trigger string (a prefix of a tag's begin string, e.g. `<function=get_weather>`), then dispatches to that tag's JSON-argument grammar, then returns to free text. Docs warn an over-general grammar (e.g. `.*`) makes later constraints ineffective. XGrammar-2 paper uses this for tool calls. — [xgrammar docs](https://xgrammar.mlc.ai/docs/structural_tag/structural_tag.html), [XGrammar-2](https://arxiv.org/pdf/2601.04426)
- A search-engine summary (not verified by me) says a BFCL v4 study found schema-constrained decoding changed AST accuracy by 0.0 points for checkpoints already producing valid calls; and that on MetaTool a Qwen2.5-3B reliability score fell from 83.6% to 60.9% under constraint (attributed to enum restrictions biasing toward emitting a tool). Treat as secondary until the papers are read.

### Inferences
- Use triggered/lazy grammar (structural_tag) rather than always-on grammar: leave a free "answer" path, constrain only after the tool-call opener, and constrain argument JSON to the tool's schema.
- Put a reasoning/"thought" field before arguments, or let the model think freely and apply the grammar only to the final call.
- If a forced-choice constraint is used, include an explicit "no tool / answer" alternative in the enum.

### Gaps
- Not verified: whether WebLLM exposes `structural_tag` in its OpenAI-compatible API (search found no WebLLM-specific docs; fetch of the xgrammar tutorial URL returned 404). JSONSchemaBench and llguidance results were not read.
- No full-paper read of the three 2026 preprints (PDFs unreadable); setup details (quantization, harness) unconfirmed.

## Deciding WHEN to call a tool

### Takeaway
Evidence is thin for <=4B. The abstention paper and the constraint-tax paper show that forcing structure shifts the call/no-call balance in both directions; nothing I read directly tests two-stage decide-then-fill, few-shot, or tool count on small models.

### Cited Findings
- Missed required tool calls is a measured failure class: Qwen3-1.7B misses 6.0% (FP16) of required calls, 17.3% after NF4 quantization; Qwen3-4B 7.3% both (BFCL single-turn, 600 generations, greedy). — [NeurIPS 2026 SLM-Agents poster](https://neurips.cc/virtual/2026/171153)
- FunctionGemma card reports BFCL relevance 61.1 and irrelevance 73.7 (0-shot), as seen in a translated card version only. — [model card](https://ai.google.dev/gemma/docs/functiongemma/model_card)
- Lee: restriction + stop is positive on items that need a tool, negative on abstention. — [arXiv 2608.13959](https://arxiv.org/abs/2608.13959)

### Inferences
- A forced decision step (single-token choice among `answer` / each tool name via a tiny grammar, then a second constrained fill step) fits the data: it removes unreadable output (the main repair effect) while keeping abstention as an explicit option. Untested; needs our own measurement.
- Fewer tools in context plausibly helps (PA-Tool reports invented tool names as a main failure), but I found no controlled tool-count study.

### Gaps
- No source found on few-shot examples, description wording, or tool count for <=4B models.

## Repair and retry

### Takeaway
Little direct evidence found. The only data point: constraint repairs unreadable output (545 of 698 repaired abstentions had no readable answer), which suggests a large share of small-model failures are format failures a parser/repair layer could catch.

### Cited Findings
- See Lee (above): repair-by-restriction fixed mostly unreadable outputs, not judgment errors. — [arXiv 2608.13959](https://arxiv.org/abs/2608.13959)

### Inferences
- Retry with validator error feedback is plausible but I have no measured self-correction rate for <=4B models.

### Gaps
- No source on JSON-repair libraries' effect or error-feedback retry success on small models.

## Thinking / reasoning mode

### Takeaway
Qwen3 thinking mode is a template switch and one preprint reports large gains on small Qwen3 for function calling; evidence is secondary and numbers conflict across sources.

### Cited Findings
- Qwen3 thinking is on by default; `enable_thinking=False` is a hard switch; `/think` and `/no_think` soft switches only work when `enable_thinking=True`. — [Qwen3-4B card](https://huggingface.co/Qwen/Qwen3-4B)
- Via search summary of the IFFC paper (not verified): Qwen3-0.6B Live accuracy 22.9% -> 57.7% with reasoning; 4B 74.6% -> 86.7% with Think. — [arXiv 2608.22472](https://arxiv.org/pdf/2608.22472)
- Constraint Tax: "reason free, constrain late" helps vs. direct schema. — [arXiv 2605.26128](https://arxiv.org/abs/2605.26128)

### Inferences
- Thinking tokens cost latency in-browser; consider thinking on for the decide step only, grammar-constrained after `</think>`. Unmeasured.

### Gaps
- IFFC full text unread; its figures conflict with another summary (Qwen3-0.6B No-Think 62.3% FP16 in a quantization snippet), so metrics/benchmarks differ. Do not combine them.

## Quantization

### Takeaway
Effect is checkpoint-specific: 4-bit increases missed tool calls for some sub-2B models and not for 4B in the evidence found.

### Cited Findings
- Qwen3-1.7B NF4: missed calls 6.0% -> 17.3% (McNemar p=0.0001); Qwen3-4B 7.3% -> 7.3%; authors say validate per checkpoint. NF4 is not WebLLM's q4f16 (MLC group quantization). — [NeurIPS 2026 poster](https://neurips.cc/virtual/2026/171153)
- Search summary of another NeurIPS 2026 submission (unverified): multi-turn BFCL v4, Q4_K_M lowered xLAM-2-3B 58.00% -> 51.75% and Qwen3-1.7B 14.50% -> 8.75%. — [NeurIPS 2026](https://neurips.cc/virtual/2026/171271)
- Search summary (unverified): Qwen3-4B Think retains 93.5% at Q4_K_M vs 94.1% FP16. — [arXiv 2608.22472](https://arxiv.org/pdf/2608.22472)

### Inferences
- Treat q4f16_1 results as needing our own A/B vs an f16 build for each model we ship; 4B likely safest.

### Gaps
- No study using MLC/WebLLM q4f16 quantization found.

## Reported scores for small models (as of Dec 2026)

### Takeaway
I could not read the BFCL leaderboard table, so I have almost no primary leaderboard scores; only FunctionGemma card values.

### Cited Findings
- FunctionGemma 270M base, 0-shot BFCL: Simple 61.6, Multiple 63.5, Parallel 39 (search summary of the model card); Mobile Actions 58% base vs 85% fine-tuned. — [model card](https://ai.google.dev/gemma/docs/functiongemma/model_card)
- BFCL multi-turn is much harder for small models (secondary figures above: 8.75%-58%). Different harnesses, not comparable.

### Gaps
- Not found: scores for Qwen3.5, Llama 3.2 1B/3B, Phi-4-mini, Gemma 3/3n, SmolLM3, LFM2/2.5, Hermes 3 3B, Granite 4 micro, xLAM-2 small (except xLAM-2-3B multi-turn above). Retrieve from the BFCL GitHub result CSVs or model cards.
