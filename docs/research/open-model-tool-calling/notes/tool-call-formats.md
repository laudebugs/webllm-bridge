# Native tool-calling formats of small open-weight models

Read on 2026-12-05. Primary source for every family is the `chat_template` of the model repo on huggingface.co, fetched as `https://huggingface.co/<org>/<model>/raw/main/{chat_template.jinja,tokenizer_config.json}`, plus the model card. Revision = the repo's `sha` from `https://huggingface.co/api/models/<repo>` on that date (first 12 characters). Where a repo is gated (Meta, Google) I read the ungated `unsloth/` mirror and say so; a mirror is a copy, not the vendor's file.

Conventions: "call" = what the model writes; "result" = what the template renders for a tool message. `⏎` = newline. Snippets are quoted from the templates, shortened.

---

## 1. Hermes 2 Pro / Hermes 3 (NousResearch)

- Repos: `NousResearch/Hermes-3-Llama-3.1-8B` @ `896ea440e5a9` (2024-09-08), `NousResearch/Hermes-2-Pro-Llama-3-8B` @ `f798274b30e7` (2024-09-14). Template is a list: `default` and `tool_use`; tools only render when `tools` is passed and the `tool_use` template is chosen. Smallest Hermes 3 is 3B-class (Hermes-3-Llama-3.2-3B exists; not read).
- Licence: Llama 3 / 3.1 community licence (HF tag `llama3`).
- **Declaration:** system turn: `You are a function calling AI model. You are provided with function signatures within <tools></tools> XML tags. ... Here are the available tools: <tools> {"type": "function", "function": {"name": ..., "description": "name(a: str) -> ... - desc ⏎ Args: ...", "parameters": {...}}} </tools>Use the following pydantic model json schema for each tool call you will make: {...FunctionCall...}` then `For each function call return a json object with function name and arguments within <tool_call></tool_call> XML tags as follows:⏎<tool_call>⏎{"name": <function-name>, "arguments": <args-dict>}⏎</tool_call><|im_end|>`. One JSON object per tool, one per line.
- **Call:** `<tool_call>⏎{"name": "get_weather", "arguments": {"city": "Paris"}}⏎</tool_call>`. Template renders history calls as `<|im_start|>assistant` then one `⏎<tool_call>⏎{...}⏎</tool_call>` per call. Parallel = several `<tool_call>` blocks in one turn. No ids. (Model card shows key order `{"arguments": ..., "name": ...}`; template and card differ in order, so parse as an object.)
- **Result:** role `tool`; consecutive tool messages are grouped inside one `<|im_start|>tool` turn, each as `<tool_response>⏎...⏎</tool_response>`; the card's example content is `{"name": "get_stock_fundamentals", "content": {...}}`.
- **Thinking:** none in the template (no `<think>`).
- **Special tokens:** `<tool_call>` (128002), `<tool_response>` (128003), `<tools>`, `</tools>`, `</tool_call>`, `</tool_response>` are single added tokens (`special: false`, so they survive `skip_special_tokens` decoding, but are one token each). `<|im_end|>` ends the turn.
- **tool_choice:** not expressible in the template; prompt-level only.

## 2. Qwen2.5 and Qwen3 (Qwen)

- Repos: `Qwen/Qwen2.5-1.5B-Instruct` @ `989aa7980e4c`, `Qwen/Qwen3-1.7B` @ `70d244cc86cc` (2025-07-26). Licence: Apache-2.0. (Qwen3 4B/0.6B share the family; `Qwen3-4B-Instruct-2507` card says non-thinking only.)
- **Declaration (Qwen3):** system turn: `[system content]\n\n# Tools\n\nYou may call one or more functions to assist with the user query.\n\nYou are provided with function signatures within <tools></tools> XML tags:\n<tools>` + one `tool | tojson` per line (full OpenAI `{"type":"function","function":{...}}` objects) + `\n</tools>\n\nFor each function call, return a json object with function name and arguments within <tool_call></tool_call> XML tags:\n<tool_call>\n{"name": <function-name>, "arguments": <args-json-object>}\n</tool_call>`. Qwen2.5 is the same text (with a default "You are Qwen, created by Alibaba Cloud" system prompt when none is given).
- **Call:** `<tool_call>⏎{"name": "get_weather", "arguments": {"city": "Paris"}}⏎</tool_call>`; parallel = repeated blocks separated by `⏎`; text may precede the first block. No ids.
- **Result:** role `tool` is rendered inside a **user** turn: `<|im_start|>user` + for each `⏎<tool_response>⏎content⏎</tool_response>` + `<|im_end|>`; consecutive tool messages share one user turn.
- **Thinking (Qwen3):** `<think>…</think>`; `enable_thinking=False` makes the generation prompt `<|im_start|>assistant⏎<think>⏎⏎</think>⏎⏎`; soft switch `/think` and `/no_think` in user/system text (card). Qwen2.5 has none.
- **Special tokens:** `<tool_call>` 151657, `</tool_call>` 151658, `<tool_response>` 151665, `</tool_response>` 151666, `<think>` 151667, `</think>` 151668: single added tokens, `special: false`. Qwen2.5 has `<tool_call>`/`</tool_call>` only.
- **tool_choice:** not in the template.

## 3. Qwen3.5 (Qwen) - a different format

- Repo: `Qwen/Qwen3.5-2B` @ `15852e8c1636` (2026-03-02; also 0.8B @ `2fc063647`, 4B @ `851bf6e80`). Licence: Apache-2.0. Card: serve with `--tool-call-parser qwen3_coder`.
- **Declaration:** system turn: `# Tools⏎⏎You have access to the following functions:⏎⏎<tools>` + `tool | tojson` per line + `⏎</tools>` + format instructions, then the user's system text after them.
- **Call (XML, not JSON):**
  ```
  <tool_call>
  <function=example_function_name>
  <parameter=example_parameter_1>
  value_1
  </parameter>
  </function>
  </tool_call>
  ```
  The template text says "ONLY reply in the following format with NO suffix" and allows reasoning text before, not after. Parallel = repeated `<tool_call>` blocks. Non-string argument values are `tojson`'d. No ids.
- **Result:** same as Qwen3: tool messages inside one `<|im_start|>user` turn, each `⏎<tool_response>⏎content⏎</tool_response>`.
- **Thinking:** generation prompt always ends `<think>⏎` (thinking on) or `<think>⏎⏎</think>⏎⏎` (default; `enable_thinking` undefined or false). The card says Qwen3.5-2B runs non-thinking by default.
- **Special tokens:** `<tool_call>` 248058, `</tool_call>` 248059, `<tool_response>`/`</tool_response>` 248066/7, `<think>`/`</think>` 248068/9, single tokens. `<function=` and `<parameter=` did not appear as added tokens, so they are plain text.
- **tool_choice:** not in the template.

## 4. Llama 3.1 / 3.2 (Meta)

- Repos: gated (`meta-llama/Llama-3.2-3B-Instruct` returned 401; its API `sha` is `0cb88a4f764b`, 2024-10-24). Read mirrors `unsloth/Llama-3.2-3B-Instruct` @ `006f5dcd1393` and `unsloth/Llama-3.1-8B-Instruct` @ `4699cc75b550`. Licence: Llama 3.2 / 3.1 community licence (`llama3.2`).
- **Declaration (default, `tools_in_user_message=true`):** system turn `Environment: ipython⏎Cutting Knowledge Date: December 2023⏎Today Date: ...`; the **first user message** is rewritten: `Given the following functions, please respond with a JSON for a function call with its proper arguments that best answers the given prompt.⏎⏎Respond in the format {"name": function name, "parameters": dictionary of argument name and its value}.Do not use variables.⏎⏎` + each tool `tojson(indent=4)` + first user text. With `tools_in_user_message=false` the same text goes in the system turn ("You have access to the following functions. To call a function, please respond with JSON for a function call.").
- **Call:** bare JSON as the whole assistant turn: `{"name": "get_weather", "parameters": {"city": "Paris"}}` then `<|eot_id|>`. Key is `parameters`, not `arguments`. The template raises `This model only supports single tool-calls at once!` for more than one call, so no parallel calls. No ids. Llama 3.1 only (builtin tools `brave_search`, `wolfram_alpha`, `code_interpreter`, set via `builtin_tools`): call renders `<|python_tag|>brave_search.call(query="...")` ended by `<|eom_id|>` (from the 3.1 template lines 74-93; not exercised).
- **Result:** role `ipython` (template accepts `tool` or `ipython`): `<|start_header_id|>ipython<|end_header_id|>⏎⏎` + content (tojson if mapping/list) + `<|eot_id|>`. One turn per result.
- **Thinking:** none.
- **Special tokens:** `<|python_tag|>` 128010 and `<|eom_id|>` 128008 are special tokens; JSON mode has no tool-specific delimiters, so detection must be by "output starts with `{`".
- **tool_choice:** not in the template.

## 5. Mistral / Ministral 3 (Mistral AI)

- Repos: `mistralai/Ministral-3-3B-Instruct-2512` @ `d07744a1b69c` (2026-11-24 last modified); `...-3B-Reasoning-2512` @ `e050096d628a` has the same tool code plus `[THINK]`. Licence: Apache-2.0.
- **Declaration:** `[AVAILABLE_TOOLS]` + `tools | tojson` (a JSON array of `{"type":"function","function":{"name","description","parameters"}}`) + `[/AVAILABLE_TOOLS]`, emitted **immediately before the first `[INST]`** (i.e. before the first user message, after `[SYSTEM_PROMPT]…[/SYSTEM_PROMPT]`). The default system prompt also contains a `# TOOL CALLING INSTRUCTIONS` section.
- **Call:** `[TOOL_CALLS]name[ARGS]{json args}`, repeated for parallel calls, then `</s>`: `[TOOL_CALLS]get_weather[ARGS]{"city": "Paris"}`. No ids rendered in this template (older Mistral v3 had 9-char ids; not seen here). Text may precede the first `[TOOL_CALLS]`.
- **Result:** role `tool` -> `[TOOL_RESULTS]content[/TOOL_RESULTS]`; consecutive tool messages are merged by the aggregation step but each keeps its own wrapper.
- **Thinking:** Instruct has none; Reasoning variant uses `[THINK]…[/THINK]` in the content.
- **Special tokens:** `[AVAILABLE_TOOLS]`, `[/AVAILABLE_TOOLS]`, `[TOOL_RESULTS]`, `[/TOOL_RESULTS]`, `[TOOL_CALLS]`, `[INST]`, `[/INST]` are in the tokenizer's special-token list; `[ARGS]` was not in that list's visible part (not confirmed as a single token). `tokenizer.json` listing failed to parse, so ids are not recorded.
- **tool_choice:** vLLM serves it with `--tool-call-parser mistral` and Mistral's API has `tool_choice`, but the template has no switch (card).

## 6. Phi-4-mini (Microsoft)

- Repo: `microsoft/Phi-4-mini-instruct` @ `cfbefacb9925` (2025-12-10). Licence: MIT.
- **Declaration:** the shipped `chat_template` has **no tool handling**: it only emits `<|system|>` + content + `<|tool|>` + `message['tools']` + `<|/tool|><|end|>` when a *system message dict* carries a `tools` string. The card: tools "wrapped by `<|tool|>` and `<|/tool|>`", "JSON dump structure", e.g. `<|system|>You are a helpful assistant with some tools.<|tool|>[{"name": "get_weather_updates", "description": "...", "parameters": {"city": {"description": "...", "type": "str", "default": "London"}}}]<|/tool|><|end|><|user|>...<|end|><|assistant|>`. Note `parameters` here is a flat map of param name to spec, not a JSON Schema object.
- **Call:** the card does not show it. Tokens `<|tool_call|>` 200025 and `<|/tool_call|>` 200026 exist, plus `<|tool_response|>` 200027. vLLM's `phi4_mini_json` parser reads `functools[{"name": ..., "arguments": {...}}]` (search summary of vLLM docs; see Not verified). Needs a live test before relying on either.
- **Result:** no template support; `<|tool_response|>` token exists. Unknown wrapper.
- **Thinking:** none (the Phi-4-mini-reasoning is a separate model, not read).
- **Special tokens:** the five tool tokens above are single added tokens (`special: false`).
- **tool_choice:** none.

## 7. Gemma 3 / Gemma 3n (Google)

- Repos: gated; read `unsloth/gemma-3-4b-it` @ `bf46152c47f5` and `unsloth/gemma-3n-E2B-it`. Official `google/gemma-3-4b-it` @ `093f9f388b31`. Licence: Gemma terms of use (HF tag `gemma`; not OSI).
- **Template has no tools at all.** It only supports `user`/`model` turns (`<start_of_turn>user⏎...<end_of_turn>⏎<start_of_turn>model⏎`); the system message is prepended to the first user turn; roles must alternate, so a `tool` role raises an error.
- **Tool calling is prompt-based:** Google's guide (search summary only) says Gemma has no tool-specific tokens and shows a system-style instruction asking for a Python-style list `[func_name1(params...)]` or JSON `{name, parameters}` with no other text. Treat as "pythonic, prompted, untrained".

## 8. FunctionGemma 270M (Google)

- Repo: `google/functiongemma-270m-it` @ `39eccb091651` (2026-01-14; gated), read via `unsloth/functiongemma-270m-it` @ `79eaaa84125b`. Licence: Gemma terms.
- **Declaration:** a first `developer` turn: `<start_of_turn>developer⏎You are a model that can do function calling with the following functions<start_function_declaration>declaration:get_weather{description:<escape>Get weather<escape>,parameters:{properties:{city:{description:<escape>City<escape>,type:<escape>STRING<escape>}},required:[<escape>city<escape>],type:<escape>OBJECT<escape>}}<end_function_declaration><end_of_turn>`. Types are upper-cased; strings are wrapped in `<escape>…<escape>`; keys sorted.
- **Call:** `<start_function_call>call:get_weather{city:<escape>Paris<escape>}<end_function_call>`; parallel = several in a row. No ids. Values: strings in `<escape>`, numbers/bools bare, lists `[...]`, maps `{...}`.
- **Result:** after a call turn the template emits `<start_function_response>` (the model is meant to continue after it); a tool message renders `<start_function_response>response:get_weather{value:<escape>text<escape>}<end_function_response>` (or `key:value` pairs for a mapping), requires the tool's `name`. Google's page: `<start_function_response>` "is an additional stop sequence for the inference engine".
- **Thinking:** none.
- **Special tokens:** ids 46-52: `<start_function_declaration>`, `<end_function_declaration>`, `<start_function_call>`, `<end_function_call>`, `<start_function_response>` (special), `<end_function_response>`, `<escape>`.
- **tool_choice:** none.

## 9. Gemma 4 (E2B / E4B)

- Repos: `google/gemma-4-E2B-it` @ `4adf15748de9` (2026-11-03, Apache-2.0); template read from `unsloth/gemma-4-E2B-it` @ `d36bdd3855c8` (2026-07-17; may be older than Google's).
- **Declaration:** `<|turn>system⏎` + optional `<|think|>⏎` + system text + one `<|tool>declaration:name{description:<|"|>...<|"|>,parameters:{...}}<tool|>` per tool + `<turn|>`.
- **Call:** `<|tool_call>call:get_weather{city:<|"|>Paris<|"|>}<tool_call|>`; repeated for parallel. The tokenizer config ships a `response_schema` whose regex is `<\|tool_call>(.*?)<tool_call\|>` then `call\:(?P<name>\w+)(?P<arguments>\{.*\})`, with a custom `gemma4-tool-call` argument parser.
- **Result:** `<|tool_response>response:get_weather{key:value,...}<tool_response|>` (non-mapping: `{value:...}`).
- **Thinking:** `<|think|>` in the system turn enables it; reasoning appears as `<|channel>thought⏎...<channel|>`.
- **Tool choice:** none seen.

## 10. SmolLM3 (HuggingFaceTB)

- Repo: `HuggingFaceTB/SmolLM3-3B` @ `a07cc9a04f16` (2025-09-10). Licence: Apache-2.0.
- **Declaration:** pass `xml_tools=` (or `tools=`) or `python_tools=`. System turn has `## Metadata ... Reasoning Mode: /think` then `### Tools⏎⏎You may call one or more functions ... <tools>⏎` + one `tool | string` per line + `</tools>⏎⏎For each function call, return a json object with function name and arguments within <tool_call></tool_call> XML tags:⏎<tool_call>⏎{"name": <function-name>, "arguments": <args-json-object>}⏎</tool_call>`. Note `tool | string` is a Python-dict repr (single quotes), not JSON, unless the caller passes strings.
- **Call (xml_tools):** `<tool_call>{"name": "get_weather", "arguments": {"city": "Copenhagen"}}</tool_call>` (card). With `python_tools` the model writes `<code>get_weather(city="Copenhagen")</code>` and a stateful Jupyter-like loop.
- **Result:** role `tool` renders as a **user** turn with raw content (`<|im_start|>user⏎content<|im_end|>`); the template has **no `<tool_response>` wrapper** and does not render assistant `tool_calls` in history at all (assistant turns print content only).
- **Thinking:** `/think` and `/no_think` in the system prompt, or `enable_thinking`; in no-think mode the generation prompt is `<|im_start|>assistant⏎<think>⏎⏎</think>⏎`.
- **Special tokens:** `<think>` 128002, `</think>` 128003, `<tool_response>` 128013/4, `<tool_call>`/`</tool_call>` 128015/6; single tokens, `special: false`.
- **tool_choice:** none.

## 11. LFM2 / LFM2.5 (Liquid AI)

- Repos: `LiquidAI/LFM2-1.2B` @ `40f3da0d0164` (2026-08-05), `LiquidAI/LFM2.5-1.2B-Instruct` @ `b9d816ab510f` (2026-11-03). Licence: LFM Open License v1.0 (HF `other`, `lfm1.0`; revenue-based commercial terms).
- **Declaration (LFM2):** appended to the system prompt: `List of tools: <|tool_list_start|>[{json}, {json}]<|tool_list_end|>`. **LFM2.5 drops the special tokens:** `List of tools: [{json}, {json}]`.
- **Call (pythonic):** `<|tool_call_start|>[get_weather(city='Paris'), get_time(tz='UTC')]<|tool_call_end|>`; parallel calls are items of one Python list; template renders strings single-quoted (card example uses double quotes), other values as JSON. Text may follow the call (`...<|tool_call_end|>Checking the status.`). No ids. LFM2.5 card: by default pythonic, "You can override this behavior by asking the model to output JSON function calls in the system prompt".
- **Result:** role `tool`. LFM2 wraps content `<|tool_response_start|>content<|tool_response_end|>`; **LFM2.5's template does not wrap** (card shows raw JSON after `<|im_start|>tool`). One `tool` turn per result.
- **Thinking:** LFM2.5 template handles `<think>…</think>` in assistant turns (kept for the last turn); no switch.
- **Special tokens:** LFM2 ids 8-13 (`<|tool_list_start|>` … `<|tool_response_end|>`) are special. In LFM2.5 `<|tool_call_start|>` (10) and `<|tool_call_end|>` (11) have `special: false` while list/response tokens remain special.
- **tool_choice:** none.

## 12. MiniCPM (openbmb)

- `openbmb/MiniCPM4-0.5B` @ `5253c7fcc5e2` (Apache-2.0): template is plain ChatML with **no tool support**.
- `openbmb/MiniCPM5-2B` @ `42433e90dad9` (2026-11-09, Apache-2.0) has tools:
  - **Declaration:** system turn: `# Tools⏎⏎You are provided with function signatures within <tools></tools> XML tags:⏎<tools>` + `tool | tojson(ensure_ascii=False)` per line + `⏎</tools>⏎⏎Tool usage guidelines:⏎- You may call zero or more functions...- When calling a function, return an XML object within <function ... </function> using:⏎<function name="function-name"><param name="param-name">param-value</param></function>⏎- param-value may be multi-line. If it contains <, & or newline characters, wrap it in a CDATA block: <param name="param-name"><![CDATA[...]]></param>`. A `<tool_def_sep>` marker in the system message places the block.
  - **Call:** `<function name="get_weather"><param name="city">Paris</param></function>`; parallel = consecutive `<function>` elements separated by `⏎`; no `<tool_call>` wrapper. No ids. Card: parse with SGLang `minicpm5` parser.
  - **Result:** tool messages inside one user turn as `⏎<tool_response>⏎content⏎</tool_response>`.
  - **Thinking:** `enable_thinking` true -> prompt ends `<think>⏎`; false -> `<think>⏎⏎</think>⏎⏎`; undefined -> nothing.
  - **Special tokens:** not checked (no `<function` token looked up).
- MiniCPM4.1-8B: card documents `enable_thinking` and `/think`/`/no_think` but its tool format was not read.

## 13. DeepSeek-R1-Distill-Qwen

- Repo: `deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B` @ `ad9f0ae0864d` (2025-02-24). Licence: MIT (Qwen-derived weights carry Apache-2.0 upstream).
- The template has **no `tools` input**. It can render history tool calls as `<｜tool▁calls▁begin｜><｜tool▁call▁begin｜>function<｜tool▁sep｜>name⏎```json⏎{args}⏎```<｜tool▁call▁end｜><｜tool▁calls▁end｜>` and results as `<｜tool▁outputs▁begin｜><｜tool▁output▁begin｜>content<｜tool▁output▁end｜>`, but never declares tools to the model; the distills were not tuned for tool calling (see Not verified). Generation prompt ends `<｜Assistant｜><think>⏎`, so reasoning is always on.

## 14. IBM Granite 3.3 and 4.0

- **Granite 4.0** `ibm-granite/granite-4.0-micro` @ `56111ae135df` (2025-11-03), Apache-2.0. Hermes/Qwen-style:
  - **Declaration:** system turn text `You are a helpful assistant with access to the following tools. You may call one or more tools ... <tools>` + `tool | tojson` per line + `⏎</tools>⏎⏎For each tool call, return a json object with function name and arguments within <tool_call></tool_call> XML tags:⏎<tool_call>⏎{"name": <function-name>, "arguments": <args-json-object>}⏎</tool_call>. If a tool does not exist ...`.
  - **Call:** `<tool_call>⏎{"name": "...", "arguments": {...}}⏎</tool_call>`, repeated for parallel, no ids. Wrapped in `<|start_of_role|>assistant<|end_of_role|>...<|end_of_text|>`.
  - **Result:** tool messages inside one `<|start_of_role|>user<|end_of_role|>` turn as `⏎<tool_response>⏎...⏎</tool_response>`.
  - **Tokens:** `<tool_call>` 100270, `</tool_call>` 100271, `<tool_response>` 100272/3, `<think>`/`</think>` 100274/5 (single tokens, `special: false`); `<think_on>`, `<think_off>` special.
- **Granite 3.3** `ibm-granite/granite-3.3-2b-instruct` @ `707f574c6205` (2025-05-08), Apache-2.0. Tools go in their own turn `<|start_of_role|>available_tools<|end_of_role|>` + `available_tools | tojson(indent=4)` + `<|end_of_text|>`, system text says "respond only with `<|tool_call|>` followed by a JSON list of tools used". `<|tool_call|>` 49154 is a special token. The template's role loop prints `message['role']` directly, so a result is a turn with whatever role string you pass (`tool` or the expected `tool_response`; not confirmed). Thinking via `thinking=true`: `<think>…</think><response>…</response>`.

---

## Format families

| Family | Declaration | Call syntax | Result wrapper | Models read |
|---|---|---|---|---|
| **A. hermes-json** (tags + JSON object) | `<tools>` JSON lines in system turn, plus a "return a json object … in `<tool_call>`" instruction | `<tool_call>⏎{"name": …, "arguments": {…}}⏎</tool_call>`, repeated for parallel | `<tool_response>…</tool_response>` (own `tool` turn for Hermes; inside a user turn for the rest) | Hermes 2 Pro / 3; Qwen2.5; Qwen3; SmolLM3 (xml_tools); Granite 4.0 (and Granite 3.3 differs, see D) |
| **B. qwen-xml** (tags + XML params) | `<tools>` JSON lines under `# Tools` | `<tool_call>⏎<function=NAME>⏎<parameter=P>⏎value⏎</parameter>⏎</function>⏎</tool_call>` | `<tool_response>` inside a user turn | Qwen3.5. MiniCPM5 is a cousin: `<function name="N"><param name="P">v</param></function>` with CDATA, no `<tool_call>` wrapper |
| **C. llama-json** (bare JSON, no delimiter) | functions pasted into first user message, `parameters` key | whole turn is `{"name": …, "parameters": {…}}`; **one call only** | role `ipython` | Llama 3.1 / 3.2 (3.1 adds `<|python_tag|>` builtin tools) |
| **D. mistral-bracket** | `[AVAILABLE_TOOLS][json array][/AVAILABLE_TOOLS]` before first user turn | `[TOOL_CALLS]name[ARGS]{json}` repeated | `[TOOL_RESULTS]…[/TOOL_RESULTS]` | Ministral 3 (and other Mistral v7+/tekken models) |
| **E. pythonic** | JSON list of tools in system prompt (`List of tools: [...]`, LFM2 adds `<|tool_list_start|>`) | `<|tool_call_start|>[f(a='x'), g()]<|tool_call_end|>` (LFM2/2.5); SmolLM3 `python_tools` uses `<code>f(a="x")</code>`; prompted Gemma 3 uses bare `[f(a=…)]` | `<|tool_response_start|>…<|tool_response_end|>` (LFM2), raw (LFM2.5) | LFM2, LFM2.5, SmolLM3 (python mode), Gemma 3 (prompted, unverified) |
| **F. dsl-delimited** (custom key:value DSL with escaped strings) | `declaration:name{…}` blocks | Gemma: `<start_function_call>call:f{a:<escape>x<escape>}<end_function_call>`; Gemma 4: `<\|tool_call>call:f{a:<\|"\|>x<\|"\|>}<tool_call\|>` | `<start_function_response>response:f{…}<end_function_response>` / `<\|tool_response>…<tool_response\|>` | FunctionGemma 270M, Gemma 4 |
| **G. tagged-json-list** | tools JSON between `<\|tool\|>…<\|/tool\|>` (Phi) or in an `available_tools` turn (Granite 3.3) | Phi-4-mini (unverified): `functools[{…}]` or `<\|tool_call\|>[{…}]<\|/tool_call\|>`; Granite 3.3: `<\|tool_call\|>[{"name":…,"arguments":…}]` | undocumented in the template | Phi-4-mini, Granite 3.3 |
| **Not tool-trained / no tool slot** | none in the template | needs prompting only | n/a | Gemma 3 (template), MiniCPM4-0.5B, DeepSeek-R1-Distill-Qwen |

Parser design implication: A, B, E(LFM) and D each need a distinct parser, but A and Granite 4.0 are the same parser, and nearly all A/B/C/G share "extract a JSON object or list with `name` and `arguments`|`parameters`". Four parsers (hermes-tag JSON, qwen-xml, bracket/pythonic, JSON-bare/list) cover everything except FunctionGemma/Gemma 4's DSL.

Cross-cutting findings:
- **No ids anywhere.** None of these templates emit or consume a tool-call id; the bridge must mint `call_<n>` ids and map them to results by order (Gemma 4's template resolves `tool_call_id` to a name in its own preprocessing, but the model never sees the id).
- **Result role is mostly a user turn** (Qwen, SmolLM3, Granite, MiniCPM5, Gemma 4 inside the model turn), a `tool` turn (Hermes, LFM) or `ipython` (Llama).
- **`<tool_call>` is a single added, non-special token** in Hermes, Qwen, SmolLM3, Granite 4: detect it by string, not by `skip_special_tokens`, and use `</tool_call>` as a stop-or-trigger string. In LFM2.5 and Phi-4-mini the delimiters are also `special: false`; in LFM2 list/response tokens are special.
- **tool_choice required/none is in no template.** It has to be done outside the template: for `none` drop `tools` from the prompt; for `required` add an instruction and/or prefill the call opener (`<tool_call>⏎{"name": "` for A, `[TOOL_CALLS]` for D) and reject plain text.
- **Thinking switches:** Qwen3 (`enable_thinking`, `/no_think`), Qwen3.5 (`enable_thinking`, default off for 2B), SmolLM3 (`/no_think`, `enable_thinking`), MiniCPM5/4.1 (`enable_thinking`), Granite 3.3 (`thinking`), Granite 4 (`<think_on>`/`<think_off>` tokens exist, switch not read), Gemma 4 (`<|think|>`), R1-distill (always).

## Licences at a glance

Apache-2.0: Qwen2.5/3/3.5, Ministral 3, SmolLM3, MiniCPM4/5, Granite 3.3/4, Gemma 4. MIT: Phi-4-mini, DeepSeek-R1 distills. Llama community licences: Llama 3.x, Hermes 2 Pro / 3 (Llama-based). Gemma terms: Gemma 3, FunctionGemma. LFM Open License v1.0: LFM2, LFM2.5.

## Not verified

- **Gemma 3 prompting format:** from a web-search summary of Google's function-calling guide (non-English renderings), not read in English; the page fetch for the English URL redirected to a Gemma 4 page. Gemma 3's own `chat_template` has no tools (verified).
- **Phi-4-mini call format and result wrapper:** the template and card show only the declaration. `functools[...]` comes from a search summary of vLLM's `phi4mini_tool_parser` docs; vLLM says it is meant for a Llama-style template, so it may not be Phi's trained format. `<|tool_call|>` / `<|/tool_call|>` / `<|tool_response|>` exist as tokens, but their use is inferred, not read.
- **Llama:** Meta's repos were gated; mirrors read. Llama 3.1 builtin-tool output (`<|python_tag|>name.call(...)`, `<|eom_id|>`) is read from the template's assistant branch only. Llama 3.2's own pythonic mode (documented by Meta for 1B/3B zero-shot, not in this template) was not read.
- **Hermes-3 3B and Hermes 4** were not read; Hermes 2 Pro and 3 share the same template text on the lines compared.
- **Mistral:** `[ARGS]` token status, token ids and whether any Mistral models emit ids in `[TOOL_CALLS]` were not checked (the `tokenizer.json` parse failed). Older Ministral/Mistral-7B templates (`[TOOL_CALLS][{"name":…,"arguments":…,"id":…}]`) were not read.
- **Granite 3.3:** tool result role string and the exact output wrapper were not seen in a sample; only the system instruction and the `<|tool_call|>` token.
- **DeepSeek-R1-Distill:** "not tuned for tool use" is my reading of the missing `tools` branch, not a vendor statement I fetched.
- **MiniCPM5 special tokens** and MiniCPM4.1 / MiniCPM-V tool formats not read. The MiniCPM5 tool format was read from the template; the card only names the `minicpm5` SGLang parser.
- **Gemma 4:** read from an `unsloth` copy dated 2026-07-17; the Google repo (updated 2026-11-03) may differ.
- **Licence for LFM2/2.5:** only the HF metadata tag (`lfm1.0`) was read, not the licence text, so the "revenue-based commercial terms" description is from memory.
- **Other families not covered:** Qwen3-Coder (same XML as Qwen3.5 per vLLM's `qwen3_coder` parser name, not read), Gemma 3n tools (template has none; same as Gemma 3), xLAM, Arcee, Falcon-H1, Hammer, Nemotron-Nano, OLMo 3, Llama 3.2 1B.
