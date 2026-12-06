import type {
  Engine,
  EngineCapabilities,
  EngineEvent,
  EngineFinishReason,
  EngineInput,
  EngineUsage,
} from "../engine.js";
import { BridgeError } from "../errors.js";

/** One scripted generation: the text the fake model writes, and optionally how it ends and what it reports. */
export interface FakeOutput {
  readonly text: string;
  /** Defaults to `"stop"`. */
  readonly finishReason?: EngineFinishReason;
  /** Defaults to 0 prompt tokens and one completion token per `text` event. */
  readonly usage?: EngineUsage;
}

/** Settings for a {@link FakeEngine}. */
export interface FakeEngineOptions {
  /** The outputs to replay, one per `generate` call, in order. A string is shorthand for `{ text }`. */
  readonly outputs: readonly (string | FakeOutput)[];
  /** How many code points each `text` event carries; the last may carry fewer. Defaults to 4. */
  readonly deltaSize?: number;
  /** Defaults to `"fake-model"`. */
  readonly id?: string;
  /** Defaults to every constraint kind, raw prompts, and a 4096-token context window. */
  readonly capabilities?: EngineCapabilities;
}

/**
 * How one `generate` call has ended so far: `"pending"` until its iteration finishes, `"done"` after the done event,
 * `"aborted"` when its signal stopped it, `"stopped-early"` when the consumer ended the iteration first, and
 * `"failed"` when it threw for any other reason.
 */
export type FakeRunOutcome = "pending" | "done" | "aborted" | "stopped-early" | "failed";

/** One `generate` call: the input it was given and how it ended. */
export interface FakeRun {
  readonly input: EngineInput;
  readonly outcome: FakeRunOutcome;
}

const DEFAULT_DELTA_SIZE = 4;

const DEFAULT_CAPABILITIES: EngineCapabilities = {
  constraints: ["structural_tag", "grammar", "json_schema", "regex"],
  rawPrompt: true,
  contextWindow: 4096,
};

/**
 * An engine that replays scripted outputs instead of running a model, so tests run offline and deterministically.
 * Each `generate` call records its input and takes the next scripted output at once, before iteration starts, so the
 * script is consumed in call order. When iteration starts, it rejects inputs its capabilities exclude, as a real
 * engine would. It does not enforce constraints, stop strings or `maxTokens`: it writes exactly what the script says.
 */
export class FakeEngine implements Engine {
  readonly id: string;
  readonly capabilities: EngineCapabilities;
  readonly #outputs: readonly FakeOutput[];
  readonly #deltaSize: number;
  readonly #runs: { input: EngineInput; outcome: FakeRunOutcome }[] = [];

  constructor(options: FakeEngineOptions) {
    const deltaSize = options.deltaSize ?? DEFAULT_DELTA_SIZE;
    if (!Number.isInteger(deltaSize) || deltaSize < 1) {
      throw new RangeError(`FakeEngine deltaSize must be a positive integer, got ${deltaSize}`);
    }
    this.id = options.id ?? "fake-model";
    this.capabilities = options.capabilities ?? DEFAULT_CAPABILITIES;
    this.#outputs = options.outputs.map((output) => (typeof output === "string" ? { text: output } : output));
    this.#deltaSize = deltaSize;
  }

  /** Every input `generate` has received, in call order. */
  get inputs(): readonly EngineInput[] {
    return this.#runs.map((run) => run.input);
  }

  /** Every `generate` call, in call order, with how it has ended so far. */
  get runs(): readonly FakeRun[] {
    return this.#runs.map((run) => ({ ...run }));
  }

  /**
   * Records the input and takes the next scripted output now; iterating the result replays that output as text
   * events and one done event. Errors, including an exhausted script, surface when iteration starts.
   */
  generate(input: EngineInput, signal?: AbortSignal): AsyncIterable<EngineEvent> {
    const run = { input, outcome: "pending" as FakeRunOutcome };
    this.#runs.push(run);
    const callNumber = this.#runs.length;
    const output = this.#outputs[callNumber - 1];
    return this.#replay(run, callNumber, output, signal);
  }

  async *#replay(
    run: { input: EngineInput; outcome: FakeRunOutcome },
    callNumber: number,
    output: FakeOutput | undefined,
    signal: AbortSignal | undefined,
  ): AsyncGenerator<EngineEvent> {
    try {
      this.#checkSupported(run.input);
      if (output === undefined) {
        throw new BridgeError(
          "engine",
          `FakeEngine has no scripted output for call ${callNumber}; its script holds ${this.#outputs.length}`,
        );
      }
      const deltas = splitIntoDeltas(output.text, this.#deltaSize);
      for (const text of deltas) {
        throwIfAborted(signal);
        yield { type: "text", text };
      }
      throwIfAborted(signal);
      run.outcome = "done";
      yield {
        type: "done",
        finishReason: output.finishReason ?? "stop",
        usage: output.usage ?? { promptTokens: 0, completionTokens: deltas.length },
      };
    } catch (error) {
      run.outcome = error instanceof BridgeError && error.kind === "aborted" ? "aborted" : "failed";
      throw error;
    } finally {
      // Reached with the outcome still pending only when the consumer stopped iterating before the done event.
      if (run.outcome === "pending") {
        run.outcome = "stopped-early";
      }
    }
  }

  #checkSupported(input: EngineInput): void {
    if (input.kind === "prompt" && !this.capabilities.rawPrompt) {
      throw new BridgeError("engine", `FakeEngine "${this.id}" does not take a raw prompt`);
    }
    const constraint = input.constraint;
    if (constraint !== undefined && !this.capabilities.constraints.includes(constraint.kind)) {
      throw new BridgeError("grammar-init", `FakeEngine "${this.id}" does not support ${constraint.kind} constraints`);
    }
  }
}

/** Splits text into pieces of `size` characters, counting code points so no piece splits a surrogate pair. */
function splitIntoDeltas(text: string, size: number): string[] {
  const characters = Array.from(text);
  const deltas: string[] = [];
  for (let start = 0; start < characters.length; start += size) {
    deltas.push(characters.slice(start, start + size).join(""));
  }
  return deltas;
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw new BridgeError("aborted", "The generation was aborted", { cause: signal.reason });
  }
}
