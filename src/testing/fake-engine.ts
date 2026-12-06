import type { Engine, EngineCapabilities, EngineEvent, EngineInput, EngineUsage } from "../engine.js";
import { BridgeError } from "../errors.js";

/** One scripted generation: the text the fake model writes, and optionally how it ends and what it reports. */
export interface FakeOutput {
  readonly text: string;
  /** Defaults to `"stop"`. */
  readonly finishReason?: "stop" | "length";
  /** Defaults to 0 prompt tokens and one completion token per `text` event. */
  readonly usage?: EngineUsage;
}

/** Settings for a {@link FakeEngine}. */
export interface FakeEngineOptions {
  /** The outputs to replay, one per `generate` call, in order. A string is shorthand for `{ text }`. */
  readonly outputs: readonly (string | FakeOutput)[];
  /** How many characters each `text` event carries; the last may carry fewer. Defaults to 4. */
  readonly deltaSize?: number;
  /** Defaults to `"fake-model"`. */
  readonly id?: string;
  /** Defaults to every constraint kind, raw prompts, and a 4096-token context window. */
  readonly capabilities?: EngineCapabilities;
}

const DEFAULT_DELTA_SIZE = 4;

const DEFAULT_CAPABILITIES: EngineCapabilities = {
  constraints: ["structural_tag", "grammar", "json_schema", "regex"],
  rawPrompt: true,
  contextWindow: 4096,
};

/**
 * An engine that replays scripted outputs instead of running a model, so tests run offline and deterministically.
 * Each `generate` call takes the next scripted output and records the input it was given, which tests read from
 * `inputs`. It does not enforce constraints, stop strings or `maxTokens`: it writes exactly what the script says.
 */
export class FakeEngine implements Engine {
  readonly id: string;
  readonly capabilities: EngineCapabilities;
  readonly #outputs: readonly FakeOutput[];
  readonly #deltaSize: number;
  readonly #inputs: EngineInput[] = [];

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
    return this.#inputs;
  }

  /** Records the input, then replays the next scripted output as text events and one done event. */
  async *generate(input: EngineInput, signal?: AbortSignal): AsyncGenerator<EngineEvent> {
    this.#inputs.push(input);
    const callNumber = this.#inputs.length;
    const output = this.#outputs[callNumber - 1];
    if (output === undefined) {
      throw new BridgeError(
        "engine",
        `FakeEngine has no scripted output for call ${callNumber}; it was given ${this.#outputs.length}`,
      );
    }

    const deltas = splitIntoDeltas(output.text, this.#deltaSize);
    for (const text of deltas) {
      throwIfAborted(signal);
      yield { type: "text", text };
    }
    throwIfAborted(signal);
    yield {
      type: "done",
      finishReason: output.finishReason ?? "stop",
      usage: output.usage ?? { promptTokens: 0, completionTokens: deltas.length },
    };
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
