import { describe, expect, it } from "vitest";
import type { EngineCapabilities, EngineEvent, EngineInput } from "../src/index.js";
import { BridgeError } from "../src/index.js";
import { FakeEngine } from "../src/testing/index.js";

const chatInput: EngineInput = { kind: "chat", messages: [{ role: "user", content: "hi" }] };

async function collect(events: AsyncIterable<EngineEvent>): Promise<EngineEvent[]> {
  const collected: EngineEvent[] = [];
  for await (const event of events) {
    collected.push(event);
  }
  return collected;
}

function textOf(events: readonly EngineEvent[]): string[] {
  return events.flatMap((event) => (event.type === "text" ? [event.text] : []));
}

describe("FakeEngine", () => {
  it("emits one character per text event with a delta size of 1", async () => {
    const engine = new FakeEngine({ outputs: ["abc"], deltaSize: 1 });

    const events = await collect(engine.generate(chatInput));

    expect(textOf(events)).toEqual(["a", "b", "c"]);
  });

  it("splits text into deltas of the configured size, the last one shorter", async () => {
    const engine = new FakeEngine({ outputs: ["abcdefg"], deltaSize: 3 });

    const events = await collect(engine.generate(chatInput));

    expect(textOf(events)).toEqual(["abc", "def", "g"]);
  });

  it("never splits a surrogate pair across deltas", async () => {
    const engine = new FakeEngine({ outputs: ["a😀b"], deltaSize: 1 });

    const events = await collect(engine.generate(chatInput));

    expect(textOf(events)).toEqual(["a", "😀", "b"]);
  });

  it("ends with exactly one done event", async () => {
    const engine = new FakeEngine({ outputs: ["abcdef"] });

    const events = await collect(engine.generate(chatInput));

    expect(events.filter((event) => event.type === "done")).toHaveLength(1);
    expect(events.at(-1)?.type).toBe("done");
  });

  it("finishes with stop and counts one completion token per text event by default", async () => {
    const engine = new FakeEngine({ outputs: ["abcdef"], deltaSize: 4 });

    const events = await collect(engine.generate(chatInput));

    expect(events.at(-1)).toEqual({
      type: "done",
      finishReason: "stop",
      usage: { promptTokens: 0, completionTokens: 2 },
    });
  });

  it("reports a scripted length finish and scripted usage on the done event", async () => {
    const usage = { promptTokens: 12, completionTokens: 5 };
    const engine = new FakeEngine({ outputs: [{ text: "cut sho", finishReason: "length", usage }] });

    const events = await collect(engine.generate(chatInput));

    expect(events.at(-1)).toEqual({ type: "done", finishReason: "length", usage });
  });

  it("emits only a done event for empty text", async () => {
    const engine = new FakeEngine({ outputs: [""] });

    const events = await collect(engine.generate(chatInput));

    expect(events).toEqual([{ type: "done", finishReason: "stop", usage: { promptTokens: 0, completionTokens: 0 } }]);
  });

  it("replays outputs in order and records every input it was given", async () => {
    const engine = new FakeEngine({ outputs: ["first", "second"], deltaSize: 10 });
    const promptInput: EngineInput = { kind: "prompt", prompt: "<|im_start|>user\nhi", maxTokens: 8 };

    const first = await collect(engine.generate(chatInput));
    const second = await collect(engine.generate(promptInput));

    expect(textOf(first)).toEqual(["first"]);
    expect(textOf(second)).toEqual(["second"]);
    expect(engine.inputs).toEqual([chatInput, promptInput]);
  });

  it("stops and throws an aborted BridgeError when aborted mid-stream", async () => {
    const engine = new FakeEngine({ outputs: ["abcdef"], deltaSize: 1 });
    const controller = new AbortController();
    const cancelReason = new Error("user cancelled");
    const received: string[] = [];

    // Abort after the first text event, as a caller cancelling mid-reply would.
    const consume = async () => {
      for await (const event of engine.generate(chatInput, controller.signal)) {
        if (event.type === "text") {
          received.push(event.text);
          controller.abort(cancelReason);
        }
      }
    };

    await expect(consume()).rejects.toMatchObject({ name: "BridgeError", kind: "aborted", cause: cancelReason });
    expect(received).toEqual(["a"]);
    expect(engine.runs.map((run) => run.outcome)).toEqual(["aborted"]);
  });

  it("throws an aborted BridgeError before any text when the signal is already aborted", async () => {
    const engine = new FakeEngine({ outputs: ["abc"] });

    await expect(collect(engine.generate(chatInput, AbortSignal.abort()))).rejects.toMatchObject({
      name: "BridgeError",
      kind: "aborted",
    });
  });

  it("throws an error naming the call number when the script runs out", async () => {
    const engine = new FakeEngine({ outputs: ["only one"] });
    await collect(engine.generate(chatInput));

    await expect(collect(engine.generate(chatInput))).rejects.toThrow(
      "FakeEngine has no scripted output for call 2; its script holds 1",
    );
    expect(engine.inputs).toHaveLength(2);
  });

  it("records each input and takes its output when generate is called, before iteration", async () => {
    const engine = new FakeEngine({ outputs: ["first", "second"], deltaSize: 10 });
    const secondInput: EngineInput = { kind: "prompt", prompt: "second" };

    const firstStream = engine.generate(chatInput);
    const secondStream = engine.generate(secondInput);

    expect(engine.inputs).toEqual([chatInput, secondInput]);
    expect(textOf(await collect(secondStream))).toEqual(["second"]);
    expect(textOf(await collect(firstStream))).toEqual(["first"]);
  });

  it("rejects a raw prompt when its capabilities exclude raw prompts", async () => {
    const capabilities: EngineCapabilities = { constraints: [], rawPrompt: false, contextWindow: 2048 };
    const engine = new FakeEngine({ outputs: ["unused"], capabilities });

    await expect(collect(engine.generate({ kind: "prompt", prompt: "hi" }))).rejects.toMatchObject({
      name: "BridgeError",
      kind: "engine",
    });
    expect(engine.runs.map((run) => run.outcome)).toEqual(["failed"]);
  });

  it("rejects a constraint kind its capabilities exclude with a grammar-init error", async () => {
    const capabilities: EngineCapabilities = { constraints: ["json_schema"], rawPrompt: true, contextWindow: 2048 };
    const engine = new FakeEngine({ outputs: ["unused"], capabilities });
    const input: EngineInput = { ...chatInput, constraint: { kind: "regex", source: "a+" } };

    await expect(collect(engine.generate(input))).rejects.toMatchObject({
      name: "BridgeError",
      kind: "grammar-init",
    });
  });

  it("records each run's outcome: done, stopped early, or still pending", async () => {
    const engine = new FakeEngine({ outputs: ["abc", "abcdef", "xyz"], deltaSize: 1 });

    await collect(engine.generate(chatInput));
    for await (const event of engine.generate(chatInput)) {
      if (event.type === "text") {
        break;
      }
    }
    engine.generate(chatInput);

    expect(engine.runs.map((run) => run.outcome)).toEqual(["done", "stopped-early", "pending"]);
  });

  it("rejects a delta size that is not a positive integer", () => {
    expect(() => new FakeEngine({ outputs: [], deltaSize: 0 })).toThrow(RangeError);
    expect(() => new FakeEngine({ outputs: [], deltaSize: 1.5 })).toThrow(RangeError);
  });

  it("uses the given id and capabilities instead of the defaults", () => {
    const capabilities = { constraints: [], rawPrompt: false, contextWindow: 2048 } as const;

    const engine = new FakeEngine({ outputs: [], id: "qwen3-test", capabilities });

    expect(engine.id).toBe("qwen3-test");
    expect(engine.capabilities).toBe(capabilities);
  });
});

describe("BridgeError", () => {
  it("carries its kind, message and cause", () => {
    const cause = new Error("adapter missing");

    const error = new BridgeError("no-webgpu", "WebGPU is not available", { cause });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("BridgeError");
    expect(error.kind).toBe("no-webgpu");
    expect(error.message).toBe("WebGPU is not available");
    expect(error.cause).toBe(cause);
  });
});
