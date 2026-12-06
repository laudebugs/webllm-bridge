import { describe, expect, it } from "vitest";
import type { EngineEvent } from "../../src/engine.js";
import { BridgeError } from "../../src/errors.js";
import { LlamaServerEngine } from "./engine-cpu.js";

// A stand-in that speaks llama-server's HTTP API, so these tests run offline; see the file for its modes.
const FAKE_SERVER = new URL("./fake-llama-server.mjs", import.meta.url).pathname;

async function withEngine(
  mode: "ok" | "prompt-mismatch" | "hang",
  run: (engine: LlamaServerEngine) => Promise<void>,
  callTimeoutMs?: number,
): Promise<void> {
  const engine = await LlamaServerEngine.start({
    serverBin: FAKE_SERVER,
    modelPath: mode,
    id: `fake-${mode}`,
    ...(callTimeoutMs === undefined ? {} : { callTimeoutMs }),
  });
  try {
    await run(engine);
  } finally {
    await engine.close();
  }
}

async function collect(events: AsyncIterable<EngineEvent>): Promise<EngineEvent[]> {
  const collected: EngineEvent[] = [];
  for await (const event of events) {
    collected.push(event);
  }
  return collected;
}

describe("LlamaServerEngine", () => {
  it("returns the reply as one text event and a done event counting the sent prompt", async () => {
    await withEngine("ok", async (engine) => {
      const events = await collect(engine.generate({ kind: "prompt", prompt: "hello" }));
      expect(events).toEqual([
        { type: "text", text: "<tool_call>" },
        { type: "done", finishReason: "stop", usage: { promptTokens: 5, completionTokens: 3 } },
      ]);
    });
  });

  it("reports a reply cut off at maxTokens as length", async () => {
    await withEngine("ok", async (engine) => {
      const events = await collect(engine.generate({ kind: "prompt", prompt: "hello", maxTokens: 3 }));
      expect(events.at(-1)).toMatchObject({ type: "done", finishReason: "length" });
    });
  });

  it("fails when the server evaluates a different number of prompt tokens, naming both counts", async () => {
    await withEngine("prompt-mismatch", async (engine) => {
      await expect(collect(engine.generate({ kind: "prompt", prompt: "hello" }))).rejects.toThrow(
        "llama-server evaluated 6 prompt tokens, but the rendered prompt has 5",
      );
    });
  });

  it("fails a call that runs past its timeout with a timeout message", async () => {
    await withEngine(
      "hang",
      async (engine) => {
        const failure = collect(engine.generate({ kind: "prompt", prompt: "hello" }));
        await expect(failure).rejects.toThrow(/^timeout: fake-hang took longer than 200 ms$/);
        await expect(failure).rejects.toBeInstanceOf(BridgeError);
      },
      200,
    );
  });

  it("fails an aborted call as aborted", async () => {
    await withEngine("hang", async (engine) => {
      const controller = new AbortController();
      const failure = collect(engine.generate({ kind: "prompt", prompt: "hello" }, controller.signal));
      controller.abort();
      await expect(failure).rejects.toMatchObject({ kind: "aborted" });
    });
  });

  it("refuses chat input, since it takes raw prompts only", async () => {
    await withEngine("ok", async (engine) => {
      const chat = engine.generate({ kind: "chat", messages: [{ role: "user", content: "hi" }] });
      await expect(collect(chat)).rejects.toThrow(/takes raw prompts only/);
    });
  });

  it("fails to start, as model-load, when the binary does not exist", async () => {
    await expect(
      LlamaServerEngine.start({ serverBin: "/nowhere/llama-server", modelPath: "ok", id: "missing" }),
    ).rejects.toMatchObject({ kind: "model-load" });
  });
});
