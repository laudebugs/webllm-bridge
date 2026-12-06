import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import type { EngineEvent, EngineUsage } from "../../src/engine.js";
import { LlamaServerEngine } from "./engine-cpu.js";
import { readPins } from "./model-store.js";
import { recordOutput } from "./record.js";

// Written by hand before the handlers exist: Qwen3's official chat template rendered for one get_weather tool and
// one user message, with thinking off. The handlers will render this prompt once they land.
const QWEN3_WEATHER_PROMPT = `<|im_start|>system
# Tools

You may call one or more functions to assist with the user query.

You are provided with function signatures within <tools></tools> XML tags:
<tools>
{"type": "function", "function": {"name": "get_weather", "description": "Get the current weather for a city.", "parameters": {"type": "object", "properties": {"city": {"type": "string", "description": "The city name"}}, "required": ["city"]}}}
</tools>

For each function call, return a json object with function name and arguments within <tool_call></tool_call> XML tags:
<tool_call>
{"name": <function-name>, "arguments": <args-json-object>}
</tool_call><|im_end|>
<|im_start|>user
What is the weather in Paris right now?<|im_end|>
<|im_start|>assistant
<think>

</think>

`;

// The token count of the same prompt rendered by Qwen3's official template in the CPU-engine spike
// (spikes/cpu-engine/results/container-4vcpu-2026-12-06.json, qwen3-0.6b, case "call"), so a drift in the
// hand-written copy shows up here rather than as a changed reply.
const TEMPLATE_PROMPT_TOKENS = 169;

const TOOL_CALL_BLOCK = /<tool_call>([\s\S]*?)<\/tool_call>/;

async function collect(events: AsyncIterable<EngineEvent>): Promise<{ text: string; usage: EngineUsage }> {
  let text = "";
  for await (const event of events) {
    if (event.type === "text") {
      text += event.text;
    } else {
      return { text, usage: event.usage };
    }
  }
  throw new Error("The engine ended without a done event");
}

function pinnedModel(id: string) {
  const model = readPins().models.find((pinned) => pinned.id === id);
  if (model === undefined) {
    throw new Error(`models.json pins no ${id}`);
  }
  return model;
}

describe("Qwen3 0.6B on llama-server", () => {
  const context = inject("realModels");
  const model = pinnedModel("qwen3-0.6b");
  let engine: LlamaServerEngine | undefined;

  beforeAll(async () => {
    // The global setup downloads every pinned model, so a pinned id always has a path.
    const modelPath = context.modelPaths[model.id] as string;
    engine = await LlamaServerEngine.start({ serverBin: context.serverBin, modelPath, id: model.id });
  });

  afterAll(async () => {
    await engine?.close();
  });

  it("answers a hermes-json weather prompt with one tool call whose JSON parses", async () => {
    if (engine === undefined) {
      throw new Error("The engine did not start");
    }
    const { text, usage } = await collect(engine.generate({ kind: "prompt", prompt: QWEN3_WEATHER_PROMPT }));
    recordOutput({ model, caseId: "smoke-hermes-json-call", prompt: QWEN3_WEATHER_PROMPT, output: text }, context);

    expect(usage.promptTokens).toBe(TEMPLATE_PROMPT_TOKENS);
    const block = TOOL_CALL_BLOCK.exec(text);
    expect(block, `no <tool_call> block in: ${text}`).not.toBeNull();
    const call: unknown = JSON.parse(block?.[1] ?? "");
    expect(call).toEqual({ name: "get_weather", arguments: { city: "Paris" } });
  });
});
