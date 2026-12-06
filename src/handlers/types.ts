// The contract every format handler meets. A handler knows one family's tool-calling format: how to write tools and
// history into a prompt, how to read calls back out of the streamed reply, and how to constrain decoding to it.

import type { EngineConstraint, EngineMessage } from "../engine.js";
import type { ChatMessage, ChatTool, ChatToolChoice } from "../wire.js";

/** What a handler renders into a prompt: the conversation, the tools it may call, and the caller's choices. */
export interface RenderInput {
  readonly messages: readonly ChatMessage[];
  readonly tools: readonly ChatTool[];
  readonly toolChoice: ChatToolChoice;
  /** Whether the model should reason before it answers, for formats whose reasoning can be switched off. */
  readonly enableReasoning: boolean;
}

/** The pair of strings around a reasoning block, such as `<think>` and `</think>`. */
export interface ReasoningMarkers {
  readonly open: string;
  readonly close: string;
}

/**
 * How a format marks reasoning, and whether it can be switched off. `render` applies the switch, so this only says
 * what the parser should expect.
 */
export interface ReasoningSpec {
  /** The markers around a reasoning block, or undefined for a format that never reasons in the open. */
  readonly markers?: ReasoningMarkers;
  /**
   * Whether the chat template opens the reasoning block in the prompt, so the reply starts inside it. The handler's
   * parser passes it to `ReasoningSplitter` as `startsInside`. Defaults to false.
   */
  readonly startsInside?: boolean;
  /** Whether `RenderInput.enableReasoning: false` turns reasoning off. */
  readonly canDisable: boolean;
}

/**
 * Where the format puts a tool's result: a `tool` turn, a `user` turn, or an `ipython` turn as Llama 3's template
 * does. An engine's chat messages have no `ipython` role, so a handler that needs one renders a raw prompt.
 */
export type ResultTurn = "tool" | "user" | "ipython";

/** One event a parser reads from the reply. A call's events come in order: start, any deltas, then end. */
export type ParsedEvent =
  | { readonly type: "content"; readonly text: string }
  | { readonly type: "reasoning"; readonly text: string }
  | { readonly type: "tool-call-start"; readonly index: number; readonly name: string }
  | { readonly type: "tool-call-delta"; readonly index: number; readonly arguments: string }
  | { readonly type: "tool-call-end"; readonly index: number };

/**
 * Reads one streamed reply; make a new parser for each reply. Feed each text delta to `push` and call `end` once the engine finishes; together they
 * return the same events, joined, however the reply was split into deltas.
 */
export interface StreamParser {
  /** Reads one delta and returns the events it completes; text that may start a marker is held back. */
  push(delta: string): ParsedEvent[];
  /** Ends the reply and returns the events for any text still held back. */
  end(): ParsedEvent[];
}

/** One tool-calling format family, such as hermes-json. */
export interface FormatHandler {
  /** The handler's id, unique within a registry. */
  readonly id: string;
  /** Renders the request as chat messages for the engine's template, or as a raw prompt string. */
  render(input: RenderInput): readonly EngineMessage[] | string;
  /** Makes a parser for one reply; `tools` are the tools the request offered. */
  createParser(tools: readonly ChatTool[]): StreamParser;
  /** The decoding constraint that holds the model to the format for this tool choice, if the format has one. */
  constraint(tools: readonly ChatTool[], choice: ChatToolChoice): EngineConstraint | undefined;
  /** How the format marks reasoning, and whether it can be switched off. */
  readonly reasoning: ReasoningSpec;
  /** Where the format puts a tool's result when it renders the history. */
  readonly resultTurn: ResultTurn;
}
