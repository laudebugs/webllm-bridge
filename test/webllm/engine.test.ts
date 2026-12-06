import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import { describe, expect, it } from "vitest";
import type { EngineConstraint, EngineEvent, EngineInput, WebLLMChatEngine } from "../../src/index.js";
import { BridgeError, fromWebLLMError, webllmEngine } from "../../src/index.js";
import type { WebLLMChatRequest, WebLLMChunk, WebLLMUsage } from "../../src/webllm/engine.js";

/** What one stub generation does. */
interface StubScript {
  /** The text deltas the model writes, one chunk each. */
  readonly deltas?: readonly string[];
  /** Defaults to "stop". */
  readonly finishReason?: string;
  /** The usage on the last chunk; null sends no usage chunk. */
  readonly usage?: WebLLMUsage | null;
  /** Thrown by `create`, as WebLLM throws request and grammar errors. */
  readonly createError?: unknown;
  /** Thrown after the deltas instead of finishing. */
  readonly streamError?: unknown;
  /** Awaited before the first chunk, standing in for prefill. */
  readonly prefill?: Promise<void>;
}

const USAGE: WebLLMUsage = {
  prompt_tokens: 12,
  completion_tokens: 3,
  extra: { time_to_first_token_s: 0.5, prefill_tokens_per_s: 24, decode_tokens_per_s: 30, grammar_init_s: 0.02 },
};

/**
 * A stand-in for WebLLM's engine that replays scripts. Like WebLLM 0.2.89, it starts generating on the first read of
 * the stream and clears its interrupt flag then, ends the stream with finish reason "abort" after an interrupt, and
 * frees its slot when the stream is closed early.
 */
class StubWebLLMEngine implements WebLLMChatEngine {
  readonly requests: WebLLMChatRequest[] = [];
  resets = 0;
  interrupts = 0;
  /** How many text deltas the stub has sent, across all generations. */
  deltasSent = 0;
  /** Awaited by `resetChat`, so a test can act while the adapter waits for the reset. */
  resetGate: Promise<void> = Promise.resolve();
  /** How many streams have started and not yet ended, and the most there ever were at once. */
  running = 0;
  mostRunning = 0;
  readonly #scripts: readonly StubScript[];
  #interrupted = false;

  constructor(scripts: readonly StubScript[]) {
    this.#scripts = scripts;
  }

  readonly chat = {
    completions: {
      create: async (request: WebLLMChatRequest): Promise<AsyncIterable<WebLLMChunk>> => {
        const script = this.#scripts[this.requests.length];
        this.requests.push(request);
        if (script === undefined) {
          throw new Error(`no stub script for request ${this.requests.length}`);
        }
        if (script.createError !== undefined) {
          throw script.createError;
        }
        return this.#stream(script);
      },
    },
  };

  interruptGenerate(): void {
    this.interrupts += 1;
    this.#interrupted = true;
  }

  async resetChat(): Promise<void> {
    this.resets += 1;
    await this.resetGate;
  }

  async *#stream(script: StubScript): AsyncGenerator<WebLLMChunk> {
    // Like WebLLM, the generator starts on the first read, which clears the interrupt flag.
    this.#interrupted = false;
    this.running += 1;
    this.mostRunning = Math.max(this.mostRunning, this.running);
    try {
      await script.prefill;
      let finishReason = script.finishReason ?? "stop";
      for (const delta of script.deltas ?? []) {
        if (this.#interrupted) {
          finishReason = "abort";
          break;
        }
        this.deltasSent += 1;
        yield { choices: [{ delta: { content: delta }, finish_reason: null }] };
      }
      if (script.streamError !== undefined) {
        throw script.streamError;
      }
      yield { choices: [{ delta: { content: "" }, finish_reason: finishReason }] };
      if (script.usage !== null) {
        yield { choices: [], usage: script.usage ?? USAGE };
      }
    } finally {
      this.running -= 1;
    }
  }
}

const OPTIONS = { modelId: "Qwen3-1.7B-q4f16_1-MLC", contextWindow: 4096 };
const chatInput: EngineInput = { kind: "chat", messages: [{ role: "user", content: "hi" }] };

async function collect(events: AsyncIterable<EngineEvent>): Promise<EngineEvent[]> {
  const collected: EngineEvent[] = [];
  for await (const event of events) {
    collected.push(event);
  }
  return collected;
}

async function failureOf(events: AsyncIterable<EngineEvent>): Promise<BridgeError> {
  try {
    await collect(events);
  } catch (error) {
    if (error instanceof BridgeError) {
      return error;
    }
    throw error;
  }
  throw new Error("the generation did not fail");
}

function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

/** Lets every pending promise callback and timer run, so a generation reaches its next await. */
function letPendingWorkRun(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** A promise and the function that settles it, for holding a stub generation in prefill. */
function gate(): { promise: Promise<void>; open: () => void } {
  let open = (): void => {};
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

describe("webllmEngine", () => {
  it("accepts every WebLLM engine class, which all implement MLCEngineInterface (checked by the compiler)", () => {
    const adapt = (engine: MLCEngineInterface) => webllmEngine(engine, OPTIONS);

    expect(adapt).toBeTypeOf("function");
  });

  it("reports the model id and what WebLLM supports", () => {
    const engine = webllmEngine(new StubWebLLMEngine([]), OPTIONS);

    expect(engine.id).toBe("Qwen3-1.7B-q4f16_1-MLC");
    expect(engine.capabilities).toEqual({
      constraints: ["structural_tag", "grammar", "json_schema"],
      rawPrompt: false,
      contextWindow: 4096,
    });
  });

  it("streams each delta as a text event, then a done event with usage and timings", async () => {
    const engine = webllmEngine(new StubWebLLMEngine([{ deltas: ["Hel", "lo"] }]), OPTIONS);

    const events = await collect(engine.generate(chatInput));

    expect(events).toEqual([
      { type: "text", text: "Hel" },
      { type: "text", text: "lo" },
      {
        type: "done",
        finishReason: "stop",
        usage: { promptTokens: 12, completionTokens: 3 },
        timings: { timeToFirstTokenS: 0.5, prefillTokensPerS: 24, decodeTokensPerS: 30, grammarInitS: 0.02 },
      },
    ]);
  });

  it("sends a streaming request with usage and never sends tools", async () => {
    const stub = new StubWebLLMEngine([{}]);
    const engine = webllmEngine(stub, OPTIONS);

    await collect(engine.generate(chatInput));

    expect(stub.requests).toEqual([
      { messages: [{ role: "user", content: "hi" }], stream: true, stream_options: { include_usage: true } },
    ]);
  });

  it("gives tool messages the empty call id WebLLM's type requires", async () => {
    const stub = new StubWebLLMEngine([{}]);
    const engine = webllmEngine(stub, OPTIONS);
    const input: EngineInput = {
      kind: "chat",
      messages: [
        { role: "system", content: "tools" },
        { role: "user", content: "weather?" },
        { role: "assistant", content: "<tool_call>{}</tool_call>" },
        { role: "tool", content: "sunny" },
      ],
    };

    await collect(engine.generate(input));

    expect(stub.requests[0]?.messages).toEqual([
      { role: "system", content: "tools" },
      { role: "user", content: "weather?" },
      { role: "assistant", content: "<tool_call>{}</tool_call>" },
      { role: "tool", content: "sunny", tool_call_id: "" },
    ]);
  });

  it("passes the token limit, temperature and stop strings", async () => {
    const stub = new StubWebLLMEngine([{}]);
    const engine = webllmEngine(stub, OPTIONS);

    await collect(engine.generate({ ...chatInput, maxTokens: 64, temperature: 0, stop: ["</tool_call>"] }));

    expect(stub.requests[0]).toMatchObject({ max_tokens: 64, temperature: 0, stop: ["</tool_call>"] });
  });

  it.each<[EngineConstraint, object]>([
    [
      { kind: "json_schema", source: '{"type":"object"}' },
      { type: "json_object", schema: '{"type":"object"}' },
    ],
    [
      { kind: "grammar", source: 'root ::= "a"' },
      { type: "grammar", grammar: 'root ::= "a"' },
    ],
    [
      { kind: "structural_tag", source: '{"type":"tag"}' },
      { type: "structural_tag", structural_tag: '{"type":"tag"}' },
    ],
  ])("sends a %o constraint as response_format %o", async (constraint, responseFormat) => {
    const stub = new StubWebLLMEngine([{}]);
    const engine = webllmEngine(stub, OPTIONS);

    await collect(engine.generate({ ...chatInput, constraint }));

    expect(stub.requests[0]?.response_format).toEqual(responseFormat);
  });

  it("rejects a regular-expression constraint as grammar-init without calling WebLLM", async () => {
    const stub = new StubWebLLMEngine([{}]);
    const engine = webllmEngine(stub, OPTIONS);

    const error = await failureOf(engine.generate({ ...chatInput, constraint: { kind: "regex", source: "a+" } }));

    expect(error.kind).toBe("grammar-init");
    expect(stub.requests).toHaveLength(0);
  });

  it("rejects a raw prompt without calling WebLLM", async () => {
    const stub = new StubWebLLMEngine([{}]);
    const engine = webllmEngine(stub, OPTIONS);

    const error = await failureOf(engine.generate({ kind: "prompt", prompt: "<|im_start|>user\nhi" }));

    expect(error.kind).toBe("engine");
    expect(stub.requests).toHaveLength(0);
  });

  it("sends enable_thinking when set, and passes the empty think block it causes through as text", async () => {
    const stub = new StubWebLLMEngine([{ deltas: ["<think>\n\n</think>\n\n", "Hi"] }]);
    const engine = webllmEngine(stub, { ...OPTIONS, enableThinking: false });

    const events = await collect(engine.generate(chatInput));

    expect(stub.requests[0]?.extra_body).toEqual({ enable_thinking: false });
    expect(events.filter((event) => event.type === "text").map((event) => event.text)).toEqual([
      "<think>\n\n</think>\n\n",
      "Hi",
    ]);
  });

  it("resets WebLLM's chat before every generation", async () => {
    const stub = new StubWebLLMEngine([{}, {}]);
    const engine = webllmEngine(stub, OPTIONS);

    await collect(engine.generate(chatInput));
    await collect(engine.generate(chatInput));

    expect(stub.resets).toBe(2);
  });

  it("leaves out the per-token grammar time WebLLM reports as NaN for a reply with no tokens", async () => {
    const usage: WebLLMUsage = {
      ...USAGE,
      completion_tokens: 0,
      extra: { ...USAGE.extra, grammar_per_token_s: Number.NaN },
    };
    const engine = webllmEngine(new StubWebLLMEngine([{ usage }]), OPTIONS);

    const events = await collect(engine.generate(chatInput));

    expect(events.at(-1)).toMatchObject({ type: "done", timings: { grammarInitS: 0.02 } });
    expect(events.at(-1)).not.toHaveProperty("timings.grammarPerTokenS");
  });

  it("reports a reply cut off at the token limit as length", async () => {
    const engine = webllmEngine(new StubWebLLMEngine([{ deltas: ["a"], finishReason: "length" }]), OPTIONS);

    const events = await collect(engine.generate(chatInput));

    expect(events.at(-1)).toMatchObject({ type: "done", finishReason: "length" });
  });

  it("interrupts WebLLM when aborted during prefill and throws aborted", async () => {
    const prefill = gate();
    const stub = new StubWebLLMEngine([{ deltas: ["a", "b"], prefill: prefill.promise }]);
    const engine = webllmEngine(stub, OPTIONS);
    const controller = new AbortController();

    const outcome = failureOf(engine.generate(chatInput, controller.signal));
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    controller.abort();
    prefill.open();
    const error = await outcome;

    expect(error.kind).toBe("aborted");
    expect(stub.interrupts).toBeGreaterThanOrEqual(1);
    expect(stub.running).toBe(0);
  });

  it("stops before WebLLM generates anything when the abort comes before the stream is first read", async () => {
    const reset = gate();
    const stub = new StubWebLLMEngine([{ deltas: ["a", "b", "c", "d"] }]);
    stub.resetGate = reset.promise;
    const engine = webllmEngine(stub, OPTIONS);
    const controller = new AbortController();

    const outcome = failureOf(engine.generate(chatInput, controller.signal));
    await new Promise((resolve) => setTimeout(resolve, 0));
    controller.abort();
    reset.open();
    const error = await outcome;

    // WebLLM would clear the interrupt from this abort when it started, so only the adapter's own check stops it.
    expect(error.kind).toBe("aborted");
    expect(stub.deltasSent).toBe(0);
    expect(stub.running).toBe(0);
  });

  it("throws aborted without calling WebLLM when the signal aborted before iteration", async () => {
    const stub = new StubWebLLMEngine([{}]);
    const engine = webllmEngine(stub, OPTIONS);
    const controller = new AbortController();
    controller.abort();

    const error = await failureOf(engine.generate(chatInput, controller.signal));

    expect(error.kind).toBe("aborted");
    expect(stub.requests).toHaveLength(0);
  });

  it("runs a second generation only after the first finishes", async () => {
    const prefill = gate();
    const stub = new StubWebLLMEngine([{ deltas: ["first"], prefill: prefill.promise }, { deltas: ["second"] }]);
    const engine = webllmEngine(stub, OPTIONS);

    const first = collect(engine.generate(chatInput));
    const second = collect(engine.generate(chatInput));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const requestsWhileFirstRuns = stub.requests.length;
    prefill.open();
    await Promise.all([first, second]);

    expect(requestsWhileFirstRuns).toBe(1);
    expect(stub.mostRunning).toBe(1);
  });

  it("stops waiting as soon as a queued generation is aborted, and the queue still moves", async () => {
    const prefill = gate();
    const stub = new StubWebLLMEngine([{ deltas: ["first"], prefill: prefill.promise }, { deltas: ["third"] }]);
    const engine = webllmEngine(stub, OPTIONS);
    const controller = new AbortController();

    const first = collect(engine.generate(chatInput));
    const queued = failureOf(engine.generate(chatInput, controller.signal));
    const third = collect(engine.generate(chatInput));
    controller.abort();
    const queuedError = await queued;
    prefill.open();
    await first;
    const thirdEvents = await third;

    expect(queuedError.kind).toBe("aborted");
    expect(stub.requests).toHaveLength(2);
    expect(thirdEvents[0]).toEqual({ type: "text", text: "third" });
  });

  it("closes WebLLM's stream when the consumer stops early, freeing the engine", async () => {
    const stub = new StubWebLLMEngine([{ deltas: ["a", "b", "c"] }, { deltas: ["next"] }]);
    const engine = webllmEngine(stub, OPTIONS);

    for await (const event of engine.generate(chatInput)) {
      expect(event).toEqual({ type: "text", text: "a" });
      break;
    }
    const deltasSentBeforeStop = stub.deltasSent;
    const runningAfterStop = stub.running;
    const next = await collect(engine.generate(chatInput));

    expect(deltasSentBeforeStop).toBe(1);
    expect(runningAfterStop).toBe(0);
    expect(next[0]).toEqual({ type: "text", text: "next" });
  });

  it("frees the engine after a failed generation", async () => {
    const stub = new StubWebLLMEngine([{ deltas: ["a"], streamError: new Error("GPU fault") }, { deltas: ["ok"] }]);
    const engine = webllmEngine(stub, OPTIONS);

    const error = await failureOf(engine.generate(chatInput));
    const next = await collect(engine.generate(chatInput));

    expect(error).toMatchObject({ kind: "engine", message: "GPU fault" });
    expect(next[0]).toEqual({ type: "text", text: "ok" });
  });

  it.each([
    ["GrammarMatcherInitError", "grammar-init"],
    ["InvalidResponseFormatStructuralTagError", "grammar-init"],
    ["WebGPUNotAvailableError", "no-webgpu"],
    ["ShaderF16SupportError", "no-webgpu"],
    ["ModelNotLoadedError", "model-load"],
    ["DeviceLostError", "model-load"],
    ["ContextWindowSizeExceededError", "context-overflow"],
    ["TypeError", "engine"],
  ])("maps WebLLM's %s to %s, keeping its message and the original as the cause", async (name, kind) => {
    const original = namedError(name, "what went wrong");
    const engine = webllmEngine(new StubWebLLMEngine([{ createError: original }]), OPTIONS);

    const error = await failureOf(engine.generate(chatInput));

    expect(error).toMatchObject({ kind, message: "what went wrong" });
    expect(error.cause).toBe(original);
  });

  it("maps an error that a worker engine sent across as a string by its class-name prefix", async () => {
    const serialized =
      "GrammarMatcherInitError: Failed to initialize the grammar matcher for response format `grammar`";
    const engine = webllmEngine(new StubWebLLMEngine([{ createError: serialized }]), OPTIONS);

    const error = await failureOf(engine.generate(chatInput));

    expect(error).toMatchObject({ kind: "grammar-init", message: serialized });
  });

  it("fails when WebLLM ends the stream without usage", async () => {
    const engine = webllmEngine(new StubWebLLMEngine([{ deltas: ["a"], usage: null }]), OPTIONS);

    const error = await failureOf(engine.generate(chatInput));

    expect(error.kind).toBe("engine");
  });

  it("fails when another caller interrupts the generation", async () => {
    const engine = webllmEngine(new StubWebLLMEngine([{ deltas: ["a"], finishReason: "abort" }]), OPTIONS);

    const error = await failureOf(engine.generate(chatInput));

    expect(error).toMatchObject({ kind: "engine", message: expect.stringContaining("interrupted") });
  });

  it("still ends as aborted when WebLLM's interrupt promise rejects, leaving no unhandled rejection", async () => {
    const prefill = gate();
    const stub = new StubWebLLMEngine([{ deltas: ["a", "b", "c"], prefill: prefill.promise }]);
    const engine = webllmEngine(
      {
        chat: stub.chat,
        resetChat: () => stub.resetChat(),
        interruptGenerate: () => Promise.reject(new Error("the worker is gone")),
      },
      OPTIONS,
    );
    const controller = new AbortController();

    const outcome = failureOf(engine.generate(chatInput, controller.signal));
    await letPendingWorkRun();
    controller.abort();
    prefill.open();
    const error = await outcome;

    // Vitest fails the run on an unhandled rejection, so reaching here also shows the rejection was handled.
    expect(error.kind).toBe("aborted");
    expect(stub.running).toBe(0);
  });
});

describe("fromWebLLMError", () => {
  it("maps an error thrown while loading a model, before any adapter exists", () => {
    const error = fromWebLLMError(namedError("WebGPUNotFoundError", "Cannot find WebGPU in the environment"));

    expect(error).toMatchObject({ kind: "no-webgpu", message: "Cannot find WebGPU in the environment" });
  });

  it("returns a BridgeError unchanged", () => {
    const original = new BridgeError("aborted", "stopped");

    expect(fromWebLLMError(original)).toBe(original);
  });
});
