# webllm-bridge

Lets open-weight models running in the browser through [WebLLM](https://github.com/mlc-ai/web-llm) do OpenAI-compatible tool calling. WebLLM 0.2.89 accepts `tools` only for five Hermes 7–8B models, as of December 2026. This library prompts each model family (Qwen, Llama, Ministral, SmolLM, LFM, Gemma, Phi and others) in the tool-call format its chat template was trained on, constrains the reply where that helps, and returns OpenAI `tool_calls`, so any OpenAI-compatible client or agent SDK can use a local model unchanged.

**Status:** research and planning. No code yet.

- Research: [docs/research/open-model-tool-calling](docs/research/open-model-tool-calling/README.md)
- Plan: [docs/plans/README.md](docs/plans/README.md)

This repository started from the [scaffold](https://github.com/laudebugs/scaffold) template; [docs/guides/using-this-scaffold.md](docs/guides/using-this-scaffold.md) describes the workflow it carries.

## Licence

MIT. See [LICENSE](LICENSE).
