// The four models the spike measures, each pinned twice: the WebLLM build the page loads, and the upstream Hugging Face
// repo whose official chat template and tokenizer.json are the reference. The upstream tokenizer is the reference,
// not the MLC copy, because the question is whether WebLLM's raw path matches what the model was trained on.
const CHATML_SPECIALS = ["<|im_start|>", "<|im_end|>", "<tool_call>", "</tool_call>", "<think>", "</think>"];
const MISTRAL_SPECIALS = [
  "<s>",
  "</s>",
  "[INST]",
  "[/INST]",
  "[TOOL_CALLS]",
  "[AVAILABLE_TOOLS]",
  "[/AVAILABLE_TOOLS]",
  "[SYSTEM_PROMPT]",
  "[/SYSTEM_PROMPT]",
];

export const MODELS = [
  {
    webllmId: "Qwen3-1.7B-q4f16_1-MLC",
    // Whether the template writes an empty thinking block when thinking is off; the chat path then needs the same flag.
    thinkingBlock: true,
    // Strings that must be one token each when they appear in a raw prompt.
    specialStrings: CHATML_SPECIALS,
    mlcRevision: "80b3abcec6c3b3f5355dc0cc99cc4fb578f192bc",
    upstream: { repo: "Qwen/Qwen3-1.7B", revision: "70d244cc86ccca08cf5af4e1e306ecf908b1ad5e" },
    // Qwen3 keeps its template inside tokenizer_config.json.
    templateFile: null,
  },
  {
    webllmId: "Qwen3.5-2B-q4f16_1-MLC",
    // Whether the template writes an empty thinking block when thinking is off; the chat path then needs the same flag.
    thinkingBlock: true,
    // Strings that must be one token each when they appear in a raw prompt.
    specialStrings: CHATML_SPECIALS,
    mlcRevision: "dd74e9c8a20c4546df85c844103bff87b6dcacad",
    upstream: { repo: "Qwen/Qwen3.5-2B", revision: "15852e8c16360a2fea060d615a32b45270f8a8fc" },
    templateFile: "chat_template.jinja",
  },
  {
    webllmId: "SmolLM3-3B-q4f16_1-MLC",
    // Whether the template writes an empty thinking block when thinking is off; the chat path then needs the same flag.
    thinkingBlock: true,
    // Strings that must be one token each when they appear in a raw prompt.
    specialStrings: CHATML_SPECIALS,
    mlcRevision: "f7d3b5969099d8b4ed0f8c9fc5fb2fc71ad00df0",
    upstream: { repo: "HuggingFaceTB/SmolLM3-3B", revision: "a07cc9a04f16550a088caea529712d1d335b0ac1" },
    templateFile: "chat_template.jinja",
    // The template writes each tool with `tool | string`, which in Python Jinja is Python's dict repr.
    // @huggingface/jinja 0.5.12 has no `string` filter for objects, so the tools go in already in that form.
    toolsAsPythonRepr: true,
  },
  {
    webllmId: "Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC",
    // Whether the template writes an empty thinking block when thinking is off; the chat path then needs the same flag.
    thinkingBlock: false,
    // Strings that must be one token each when they appear in a raw prompt.
    specialStrings: MISTRAL_SPECIALS,
    mlcRevision: "eebad8da4ac64947d8dc9507007fc0279bf52454",
    upstream: { repo: "mistralai/Ministral-3-3B-Instruct-2512", revision: "d07744a1b69c36ce86636d90ac03c7ca710d40d4" },
    templateFile: "chat_template.jinja",
  },
];

export const WEATHER_TOOL = {
  type: "function",
  function: {
    name: "get_weather",
    description: "Get the current weather for a city.",
    parameters: {
      type: "object",
      properties: { city: { type: "string", description: "The city name" } },
      required: ["city"],
    },
  },
};

// Two prompts per model. "tools" is rendered with the template's own tool section, for the token-boundary and stop
// checks. "plain" uses only a system and a user message, so the chat path can take the identical conversation: the
// chat path refuses `tools` for these models.
export const CONVERSATIONS = {
  tools: {
    tools: [WEATHER_TOOL],
    messages: [{ role: "user", content: "What is the weather in Paris right now?" }],
  },
  plain: {
    messages: [
      { role: "system", content: "You are a concise assistant." },
      { role: "user", content: "What is 2 + 2? Reply with the number only." },
    ],
  },
};

// Templates that print today's date get this one, so a rerun renders the same prompt.
export const FIXED_DATE = new Date("2026-12-06T12:00:00Z");
