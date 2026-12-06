// Adapts a WebLLM engine to the bridge's Engine interface. The bridge renders tools into the prompt itself, so the
// adapter never sends `tools`: WebLLM 0.2.89 accepts them only for five Hermes models and throws for every other.
import type {
  ConstraintKind,
  Engine,
  EngineCapabilities,
  EngineConstraint,
  EngineEvent,
  EngineFinishReason,
  EngineInput,
  EngineMessage,
  EngineTimings,
  EngineUsage,
} from "../engine.js";
import { BridgeError } from "../errors.js";
import { fromWebLLMError } from "./errors.js";

/** A message in the shape WebLLM's chat API takes. */
export type WebLLMMessage =
  | { readonly role: "system" | "user" | "assistant"; readonly content: string }
  | { readonly role: "tool"; readonly content: string; readonly tool_call_id: string };

/** A decoding constraint in the shape of WebLLM's `response_format`. */
export type WebLLMResponseFormat =
  | { readonly type: "json_object"; readonly schema: string }
  | { readonly type: "grammar"; readonly grammar: string }
  | { readonly type: "structural_tag"; readonly structural_tag: string };

/** The streaming chat request the adapter sends. */
export interface WebLLMChatRequest {
  readonly messages: WebLLMMessage[];
  readonly stream: true;
  readonly stream_options: { readonly include_usage: true };
  readonly max_tokens?: number;
  readonly temperature?: number;
  readonly stop?: string[];
  readonly response_format?: WebLLMResponseFormat;
  readonly extra_body?: { readonly enable_thinking: boolean };
}

/** The token counts and timings WebLLM reports on the last chunk of a stream. */
export interface WebLLMUsage {
  readonly prompt_tokens: number;
  readonly completion_tokens: number;
  readonly extra: {
    readonly time_to_first_token_s: number;
    readonly prefill_tokens_per_s: number;
    readonly decode_tokens_per_s: number;
    readonly grammar_init_s?: number;
    readonly grammar_per_token_s?: number;
  };
}

/** One chunk of WebLLM's chat stream: a text delta, the finish reason, or, last, the usage. */
export interface WebLLMChunk {
  readonly choices: readonly {
    readonly delta: { readonly content?: string | null };
    readonly finish_reason: string | null;
  }[];
  readonly usage?: WebLLMUsage | null;
}

/**
 * The parts of WebLLM's engine the adapter uses. `MLCEngine`, `WebWorkerMLCEngine` and `ServiceWorkerMLCEngine` all
 * have them, so the caller decides where the model runs.
 */
export interface WebLLMChatEngine {
  readonly chat: {
    readonly completions: { create(request: WebLLMChatRequest): Promise<AsyncIterable<WebLLMChunk>> };
  };
  /** `MLCEngine` returns a promise here and the worker engines return nothing. */
  interruptGenerate(): void | Promise<void>;
  resetChat(): Promise<void>;
}

/** What the adapter must be told about the model, because WebLLM's engine does not expose it. */
export interface WebLLMEngineOptions {
  /** The `model_id` the engine has loaded. */
  readonly modelId: string;
  /** The loaded model's `context_window_size`, prompt and completion together. */
  readonly contextWindow: number;
  /**
   * Sent as WebLLM's `enable_thinking` when set; when unset, nothing is sent and the model thinks as its template
   * decides. False makes WebLLM write an empty `<think></think>` block at the start
   * of every reply, for any model; the handler's reasoning splitter removes it.
   */
  readonly enableThinking?: boolean;
}

// WebLLM 0.2.89 has no regular-expression constraint.
const WEBLLM_CONSTRAINTS: readonly ConstraintKind[] = ["structural_tag", "grammar", "json_schema"];

/**
 * Adapts an already-loaded WebLLM engine to the bridge's `Engine` interface. The adapter assumes it is the engine's
 * only user: it runs one generation at a time, queuing the rest, and aborts by interrupting whatever the engine is
 * generating. A consumer must finish each iteration it starts, or end it with `break` or `return()`; one left
 * suspended holds up every later generation.
 */
export function webllmEngine(engine: WebLLMChatEngine, options: WebLLMEngineOptions): Engine {
  return new WebLLMEngine(engine, options);
}

class WebLLMEngine implements Engine {
  readonly id: string;
  readonly capabilities: EngineCapabilities;
  readonly #engine: WebLLMChatEngine;
  readonly #enableThinking: boolean | undefined;
  /** Settles when the last generation queued so far has finished. */
  #lastTurn: Promise<void> = Promise.resolve();

  constructor(engine: WebLLMChatEngine, options: WebLLMEngineOptions) {
    this.id = options.modelId;
    this.capabilities = { constraints: WEBLLM_CONSTRAINTS, rawPrompt: false, contextWindow: options.contextWindow };
    this.#engine = engine;
    this.#enableThinking = options.enableThinking;
  }

  generate(input: EngineInput, signal?: AbortSignal): AsyncIterable<EngineEvent> {
    return this.#run(input, signal);
  }

  async *#run(input: EngineInput, signal: AbortSignal | undefined): AsyncGenerator<EngineEvent> {
    // Queue when iteration starts, not when `generate` is called: a result that is never iterated must not hold up
    // every generation after it.
    const previousTurn = this.#lastTurn;
    const thisTurn = deferred();
    // The next generation waits for every earlier one, not only this one: an aborted turn ends at once, while the
    // turn before it may still run.
    this.#lastTurn = previousTurn.then(() => thisTurn.promise);
    try {
      const request = this.#toRequest(input);
      await waitForTurn(previousTurn, signal);
      yield* this.#stream(request, signal);
    } catch (error) {
      throw fromWebLLMError(error);
    } finally {
      thisTurn.resolve();
    }
  }

  async *#stream(request: WebLLMChatRequest, signal: AbortSignal | undefined): AsyncGenerator<EngineEvent> {
    const interrupt = (): void => {
      // A failed interrupt only lets the model run on to the next chunk, where the abort check below ends it.
      Promise.resolve(this.#engine.interruptGenerate()).catch(() => {});
    };
    signal?.addEventListener("abort", interrupt);
    let openChunks: AsyncIterator<WebLLMChunk> | undefined;
    try {
      // Not needed for correctness, since WebLLM resets on its own when a conversation does not continue the last
      // one. Resetting always makes `prompt_tokens` count the whole prompt and every request start from the same
      // state; reusing the KV cache across turns waits on measured per-turn timings.
      await this.#engine.resetChat();
      openChunks = (await this.#engine.chat.completions.create(request))[Symbol.asyncIterator]();
      let finishReason: string | null = null;
      let usage: WebLLMUsage | undefined;
      for (;;) {
        // WebLLM starts generating on the first read and clears its interrupt flag then, so an abort that came
        // earlier is seen here, before any prefill. Later, it is seen at the first chunk after the interrupt.
        throwIfAborted(signal);
        const result = await openChunks.next().catch((error: unknown) => {
          // A stream that threw has ended; there is nothing to close.
          openChunks = undefined;
          throw error;
        });
        if (result.done) {
          openChunks = undefined;
          break;
        }
        const choice = result.value.choices[0];
        if (choice?.delta.content) {
          yield { type: "text", text: choice.delta.content };
        }
        finishReason = choice?.finish_reason ?? finishReason;
        usage = result.value.usage ?? usage;
      }
      yield toDoneEvent(finishReason, usage);
    } finally {
      signal?.removeEventListener("abort", interrupt);
      // Closing WebLLM's stream early stops the model and releases its lock, so the engine is free for the next
      // generation. A worker engine forwards the close to its stream.
      await openChunks?.return?.();
    }
  }

  #toRequest(input: EngineInput): WebLLMChatRequest {
    if (input.kind === "prompt") {
      throw new BridgeError("engine", `The WebLLM engine for "${this.id}" takes chat messages, not a raw prompt`);
    }
    return {
      messages: input.messages.map(toWebLLMMessage),
      stream: true,
      stream_options: { include_usage: true },
      ...(input.maxTokens === undefined ? {} : { max_tokens: input.maxTokens }),
      ...(input.temperature === undefined ? {} : { temperature: input.temperature }),
      ...(input.stop === undefined ? {} : { stop: [...input.stop] }),
      ...(input.constraint === undefined ? {} : { response_format: toResponseFormat(input.constraint) }),
      ...(this.#enableThinking === undefined ? {} : { extra_body: { enable_thinking: this.#enableThinking } }),
    };
  }
}

/** A promise and the function that settles it. */
function deferred(): { readonly promise: Promise<void>; readonly resolve: () => void } {
  let resolve = (): void => {};
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

/** Waits for the generation before this one to finish, or throws as soon as `signal` aborts. */
async function waitForTurn(previousTurn: Promise<void>, signal: AbortSignal | undefined): Promise<void> {
  throwIfAborted(signal);
  if (signal === undefined) {
    return previousTurn;
  }
  let stopListening = (): void => {};
  const aborted = new Promise<never>((_, reject) => {
    const onAbort = (): void => reject(abortedError(signal));
    signal.addEventListener("abort", onAbort, { once: true });
    stopListening = () => signal.removeEventListener("abort", onAbort);
  });
  try {
    await Promise.race([previousTurn, aborted]);
  } finally {
    stopListening();
  }
}

function toWebLLMMessage(message: EngineMessage): WebLLMMessage {
  if (message.role === "tool") {
    // WebLLM requires a tool_call_id on the type but never reads it; the bridge has already written the call into
    // the text.
    return { role: "tool", content: message.content, tool_call_id: "" };
  }
  return { role: message.role, content: message.content };
}

function toResponseFormat(constraint: EngineConstraint): WebLLMResponseFormat {
  switch (constraint.kind) {
    case "json_schema":
      return { type: "json_object", schema: constraint.source };
    case "grammar":
      return { type: "grammar", grammar: constraint.source };
    case "structural_tag":
      return { type: "structural_tag", structural_tag: constraint.source };
    case "regex":
      throw new BridgeError("grammar-init", "WebLLM has no regular-expression constraint");
  }
}

/** Throws when WebLLM ended the stream without the usage the request asked for. */
function toDoneEvent(finishReason: string | null, usage: WebLLMUsage | undefined): EngineEvent {
  if (usage === undefined) {
    throw new BridgeError("engine", "WebLLM ended the stream without reporting usage");
  }
  return {
    type: "done",
    finishReason: toFinishReason(finishReason),
    usage: toUsage(usage),
    timings: toTimings(usage.extra),
  };
}

function toFinishReason(finishReason: string | null): EngineFinishReason {
  switch (finishReason) {
    case "length":
      return "length";
    case "stop":
      return "stop";
    case "abort":
      // Only an interrupt from outside the adapter ends a stream this way, since the adapter's own abort throws first.
      throw new BridgeError("engine", "WebLLM's generation was interrupted by another caller");
    default:
      throw new BridgeError("engine", `WebLLM ended the stream with finish reason ${String(finishReason)}`);
  }
}

function toUsage(usage: WebLLMUsage): EngineUsage {
  return { promptTokens: usage.prompt_tokens, completionTokens: usage.completion_tokens };
}

function toTimings(extra: WebLLMUsage["extra"]): EngineTimings {
  return {
    timeToFirstTokenSeconds: extra.time_to_first_token_s,
    prefillTokensPerSecond: extra.prefill_tokens_per_s,
    decodeTokensPerSecond: extra.decode_tokens_per_s,
    ...(extra.grammar_init_s === undefined ? {} : { grammarInitSeconds: extra.grammar_init_s }),
    // WebLLM divides by the completion token count, so a reply with no tokens reports NaN.
    ...(Number.isFinite(extra.grammar_per_token_s) ? { grammarSecondsPerToken: extra.grammar_per_token_s } : {}),
  };
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw abortedError(signal);
  }
}

function abortedError(signal: AbortSignal): BridgeError {
  return new BridgeError("aborted", "The generation was aborted", { cause: signal.reason });
}
