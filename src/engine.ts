// The interface between the bridge and whatever runs the model. The bridge renders prompts, builds constraints and
// parses replies itself; an engine only turns an input into a stream of text.

/** A kind of decoding constraint an engine can enforce. */
export type ConstraintKind = "structural_tag" | "grammar" | "json_schema" | "regex";

/**
 * A decoding constraint, in the text form the engine takes for its kind: a structural tag as JSON text, a grammar
 * in EBNF, a JSON Schema as JSON text, or a regular expression.
 */
export interface EngineConstraint {
  readonly kind: ConstraintKind;
  readonly source: string;
}

/** One message of a chat input. Content is plain text: the bridge has already rendered tools and calls into it. */
export interface EngineMessage {
  readonly role: "system" | "user" | "assistant" | "tool";
  readonly content: string;
}

/** Settings for one generation, shared by both kinds of input. */
export interface GenerationOptions {
  /** The most tokens to generate before the engine stops with `"length"`. */
  readonly maxTokens?: number;
  /** The sampling temperature; the engine's own default when absent. */
  readonly temperature?: number;
  /** Strings that end the generation when the model writes one; the stop string is not part of the output. */
  readonly stop?: readonly string[];
  /** The decoding constraint to enforce; its kind must be in the engine's `capabilities.constraints`. */
  readonly constraint?: EngineConstraint;
}

/**
 * What an engine generates from: chat messages that the engine renders with the model's own template, or a raw
 * prompt that the bridge rendered. Only an engine whose `capabilities.rawPrompt` is true takes a raw prompt.
 */
export type EngineInput =
  | (GenerationOptions & { readonly kind: "chat"; readonly messages: readonly EngineMessage[] })
  | (GenerationOptions & { readonly kind: "prompt"; readonly prompt: string });

/** The token counts of one generation. */
export interface EngineUsage {
  readonly promptTokens: number;
  readonly completionTokens: number;
}

/** Why a generation ended: `"stop"` when the model ended its turn or wrote a stop string, `"length"` at `maxTokens`. */
export type EngineFinishReason = "stop" | "length";

/**
 * How long one generation took, in seconds, as the engine measured it. Grammar times appear only when the engine
 * reports them for the constraint used: WebLLM 0.2.89 reports them for grammars and JSON schemas, not for structural
 * tags.
 */
export interface EngineTimings {
  readonly timeToFirstTokenSeconds: number;
  readonly prefillTokensPerSecond: number;
  readonly decodeTokensPerSecond: number;
  /** The time spent building the grammar matcher before the first token. */
  readonly grammarInitSeconds?: number;
  /** The mean time per token the grammar matcher spent masking and accepting tokens. */
  readonly grammarSecondsPerToken?: number;
}

/**
 * One event of a generation: any number of `text` events, then exactly one `done` event. `timings` is present when
 * the engine reports them.
 */
export type EngineEvent =
  | { readonly type: "text"; readonly text: string }
  | {
      readonly type: "done";
      readonly finishReason: EngineFinishReason;
      readonly usage: EngineUsage;
      readonly timings?: EngineTimings;
    };

/** What an engine can do, so the bridge can choose a strategy that the engine supports. */
export interface EngineCapabilities {
  /** The constraint kinds `generate` accepts; empty when the engine cannot constrain decoding. */
  readonly constraints: readonly ConstraintKind[];
  /** Whether `generate` takes a raw prompt as well as chat messages. */
  readonly rawPrompt: boolean;
  /** The model's context window in tokens, prompt and completion together. */
  readonly contextWindow: number;
}

/** Runs one loaded model. */
export interface Engine {
  /** The id of the loaded model. */
  readonly id: string;
  readonly capabilities: EngineCapabilities;
  /**
   * Generates from one input. Aborting `signal` stops the generation, and the iterator then throws a `BridgeError`
   * of kind `"aborted"`. Ending the iteration early, with `break` or `return()`, also stops the generation and frees
   * the engine. An engine runs one generation at a time. It may queue later calls itself; if it does not, the caller
   * must.
   */
  generate(input: EngineInput, signal?: AbortSignal): AsyncIterable<EngineEvent>;
}
