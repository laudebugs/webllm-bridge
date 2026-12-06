# webllm-bridge

Lets open-weight models running in the browser through [WebLLM](https://github.com/mlc-ai/web-llm) do OpenAI-compatible tool calling. WebLLM 0.2.89 accepts `tools` only for five Hermes 7–8B models, as of December 2026. This library prompts each model family (Qwen, Llama, Ministral, SmolLM, LFM, Gemma, Phi and others) in the tool-call format its chat template was trained on, constrains the reply where that helps, and returns OpenAI `tool_calls`, so any OpenAI-compatible client or agent SDK can use a local model unchanged.

**Status:** early development and unpublished. As of December 2026, `src/` holds the OpenAI wire types, the engine interface with a fake engine for tests, and the format-handler contract with its streaming-parser utilities. The first usable release will be version 0.1, which adds `createFetch()`. `make todos` prints the [todo board](docs/todos/README.md), which tracks the order of work.

- Research: [docs/research/open-model-tool-calling](docs/research/open-model-tool-calling/README.md)
- Plan: [docs/plans/build-the-bridge.md](docs/plans/build-the-bridge.md)
- Decisions: [docs/decisions](docs/decisions/README.md)

This repository started from the [scaffold](https://github.com/laudebugs/scaffold) template; [docs/guides/using-this-scaffold.md](docs/guides/using-this-scaffold.md) describes the workflow it carries.

## Licence

MIT. See [LICENSE](LICENSE).
