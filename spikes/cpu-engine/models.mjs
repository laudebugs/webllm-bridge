// The models this spike measures, each pinned to a Hugging Face commit so a rerun loads the same bytes.
// `gguf` feeds node-llama-cpp and llama-server; `onnx` feeds Transformers.js and also supplies the
// chat template every engine's raw prompt is rendered from, so every engine sees identical text.
export const MODELS = [
  {
    id: "qwen3-0.6b",
    licence: "apache-2.0",
    gguf: {
      repo: "unsloth/Qwen3-0.6B-GGUF",
      revision: "50968a4468ef4233ed78cd7c3de230dd1d61a56b",
      file: "Qwen3-0.6B-Q4_K_M.gguf",
      sha256: "ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a",
    },
    onnx: { repo: "onnx-community/Qwen3-0.6B-ONNX", revision: "79346d370dfae34801d26993fda9ae2372900fd0" },
    templateArgs: { enable_thinking: false },
  },
  {
    id: "qwen3.5-0.8b",
    licence: "apache-2.0",
    gguf: {
      repo: "unsloth/Qwen3.5-0.8B-GGUF",
      revision: "6ab461498e2023f6e3c1baea90a8f0fe38ab64d0",
      file: "Qwen3.5-0.8B-Q4_K_M.gguf",
      sha256: "bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517",
    },
    onnx: { repo: "onnx-community/Qwen3.5-0.8B-Text-ONNX", revision: "25cdf33f386b487a25f3d743e86442517bdb77ff" },
    templateArgs: { enable_thinking: false },
  },
  {
    id: "smollm2-360m",
    licence: "apache-2.0",
    gguf: {
      repo: "bartowski/SmolLM2-360M-Instruct-GGUF",
      revision: "7be6f65f1db715fe5dc5a4634c0d459b4eed42ec",
      file: "SmolLM2-360M-Instruct-Q4_K_M.gguf",
      sha256: "2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2",
    },
    onnx: { repo: "onnx-community/SmolLM2-360M-Instruct-ONNX", revision: "fe7c7db4c8921c9e3fa1c65cfd296fb3b1b1a8f9" },
    templateArgs: {},
  },
  {
    id: "lfm2.5-350m",
    licence: "lfm1.0",
    gguf: {
      repo: "LiquidAI/LFM2.5-350M-GGUF",
      revision: "657e078c94084481950a2d555a941481f715536b",
      file: "LFM2.5-350M-Q4_K_M.gguf",
      sha256: "7e6f72643caafc9a68256686638c4d7916f2cec76d1df478d4c3ddcd95a6aed4",
    },
    onnx: { repo: "onnx-community/LFM2.5-350M-ONNX", revision: "7dd4999565b0342c381ba90a3d8fc467d6df19c4" },
    templateArgs: {},
  },
  {
    id: "llama3.2-1b",
    licence: "llama3.2",
    gguf: {
      repo: "bartowski/Llama-3.2-1B-Instruct-GGUF",
      revision: "067b946cf014b7c697f3654f621d577a3e3afd1c",
      file: "Llama-3.2-1B-Instruct-Q4_K_M.gguf",
      sha256: "6f85a640a97cf2bf5b8e764087b1e83da0fdb51d7c9fab7d0fece9385611df83",
    },
    onnx: { repo: "onnx-community/Llama-3.2-1B-Instruct-ONNX", revision: "82ac69368916173bad498ad390290faab92d4fb0" },
    // The template writes today's date into the system prompt; a fixed date keeps the prompt reproducible.
    templateArgs: { date_string: "06 Dec 2026" },
  },
];

// Two cases per model: one where the right reply is a tool call, one where it is a plain answer.
// Short, so a run measures engine behaviour rather than long-generation speed.
const WEATHER_TOOL = {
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

export const CASES = [
  {
    id: "call",
    tools: [WEATHER_TOOL],
    messages: [{ role: "user", content: "What is the weather in Paris right now?" }],
  },
  {
    id: "answer",
    tools: [WEATHER_TOOL],
    messages: [{ role: "user", content: "What is 2 + 2? Reply with the number only." }],
  },
];
