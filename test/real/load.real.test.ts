import { describe, expect, inject, it } from "vitest";
import { LlamaServerEngine } from "./engine-cpu.js";
import { readPins } from "./model-store.js";

// A family joins the CPU tier only once the pinned llama.cpp build loads its GGUF and generates from it. A family
// that fails here runs only in the WebGPU tier.
describe("every pinned model", () => {
  const context = inject("realModels");

  it.each(readPins().models.map((model) => [model.id]))("%s loads and generates", async (id) => {
    // The global setup downloads every pinned model, so a pinned id always has a path.
    const modelPath = context.modelPaths[id] as string;
    const engine = await LlamaServerEngine.start({ serverBin: context.serverBin, modelPath, id });
    try {
      const finishes: string[] = [];
      for await (const event of engine.generate({ kind: "prompt", prompt: "Hello", maxTokens: 1 })) {
        if (event.type === "done") {
          finishes.push(event.finishReason);
        }
      }
      expect(finishes).toHaveLength(1);
    } finally {
      await engine.close();
    }
  });
});
