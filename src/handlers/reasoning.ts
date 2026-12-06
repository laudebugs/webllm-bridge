// Reasoning models write a block of reasoning, such as `<think>…</think>`, before the answer or the tool call. The
// splitter takes that leading block off the stream as reasoning, so the tool-call parser only sees the rest.
// Only a leading block counts: a marker later in the reply is the model's own text.

import { partialMarkerLength } from "./holdback.js";
import type { ParsedEvent, ReasoningMarkers } from "./types.js";

/** A piece of the reply that the splitter has classed as reasoning or as content. */
export type ReasoningEvent = Extract<ParsedEvent, { readonly type: "content" | "reasoning" }>;

/** Settings for a {@link ReasoningSplitter}. */
export interface ReasoningSplitterOptions {
  /**
   * Whether the reply starts inside a reasoning block, because the prompt already opened it, as some chat templates
   * do. Then everything up to the first closing marker is reasoning. Defaults to false.
   */
  readonly startsInside?: boolean;
}

type State =
  | "start" // only whitespace or a possible marker seen so far
  | "reasoning" // inside the leading block
  | "after-block" // after the block, skipping the whitespace that follows it
  | "content"; // everything else is content, unchanged

/**
 * Splits a leading reasoning block off a streamed reply. Reasoning is trimmed of the whitespace around it, as is the
 * start of the content after the block. A reply cut off inside the block, at a length stop, is all reasoning. A
 * closing marker at the very start, with no opening one, is an empty block, as Qwen3 and SmolLM3 sometimes write.
 */
export class ReasoningSplitter {
  readonly #markers: ReasoningMarkers;
  #state: State;
  #pending = "";
  #reasoningStarted = false;

  constructor(markers: ReasoningMarkers, options: ReasoningSplitterOptions = {}) {
    if (markers.open === "" || markers.close === "") {
      throw new RangeError("ReasoningSplitter markers may not be empty");
    }
    this.#markers = markers;
    this.#state = options.startsInside === true ? "reasoning" : "start";
  }

  /** Reads one delta and returns the reasoning and content it settles. */
  push(delta: string): ReasoningEvent[] {
    const events: ReasoningEvent[] = [];
    this.#read(delta, events);
    return events;
  }

  /** Ends the reply and returns whatever is still held back. */
  end(): ReasoningEvent[] {
    const held = this.#pending;
    this.#pending = "";
    if (this.#state === "reasoning") {
      return reasoningEvents(this.#reasoningStarted ? held.trimEnd() : held.trim());
    }
    return held === "" ? [] : [{ type: "content", text: held }];
  }

  #read(delta: string, events: ReasoningEvent[]): void {
    switch (this.#state) {
      case "start":
        this.#readStart(delta, events);
        return;
      case "reasoning":
        this.#readReasoning(delta, events);
        return;
      case "after-block":
        this.#readAfterBlock(delta, events);
        return;
      case "content":
        if (delta !== "") events.push({ type: "content", text: delta });
        return;
    }
  }

  #readStart(delta: string, events: ReasoningEvent[]): void {
    const text = this.#pending + delta;
    const trimmed = text.trimStart();
    const { open, close } = this.#markers;
    if (trimmed.startsWith(open)) {
      this.#pending = "";
      this.#state = "reasoning";
      this.#readReasoning(trimmed.slice(open.length), events);
      return;
    }
    if (trimmed.startsWith(close)) {
      this.#pending = "";
      this.#state = "after-block";
      this.#readAfterBlock(trimmed.slice(close.length), events);
      return;
    }
    if (open.startsWith(trimmed) || close.startsWith(trimmed)) {
      this.#pending = text;
      return;
    }
    this.#pending = "";
    this.#state = "content";
    events.push({ type: "content", text });
  }

  #readReasoning(delta: string, events: ReasoningEvent[]): void {
    const text = this.#pending + delta;
    const { close } = this.#markers;
    const closeIndex = text.indexOf(close);
    if (closeIndex !== -1) {
      this.#pending = "";
      this.#emitReasoning(text.slice(0, closeIndex).trimEnd(), events);
      this.#state = "after-block";
      this.#readAfterBlock(text.slice(closeIndex + close.length), events);
      return;
    }
    // Hold back a tail that may still become the closing marker, and the whitespace before it, which is trimmed
    // if the block closes there.
    let cut = text.length - partialMarkerLength(text, [close]);
    while (cut > 0 && /\s/.test(text.charAt(cut - 1))) cut--;
    this.#pending = text.slice(cut);
    this.#emitReasoning(text.slice(0, cut), events);
  }

  #readAfterBlock(delta: string, events: ReasoningEvent[]): void {
    const text = delta.trimStart();
    if (text === "") return;
    this.#state = "content";
    events.push({ type: "content", text });
  }

  #emitReasoning(text: string, events: ReasoningEvent[]): void {
    const released = this.#reasoningStarted ? text : text.trimStart();
    if (released === "") return;
    this.#reasoningStarted = true;
    events.push({ type: "reasoning", text: released });
  }
}

function reasoningEvents(text: string): ReasoningEvent[] {
  return text === "" ? [] : [{ type: "reasoning", text }];
}
