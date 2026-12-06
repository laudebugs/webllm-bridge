// Reasoning models write a block of reasoning, such as `<think>…</think>`, before the answer or the tool call. The
// splitter takes that leading block off the stream as reasoning, so the tool-call parser only sees the rest.
// Only a leading block counts: a marker later in the reply is the model's own text.

import { assertStreamableMarkers, findFirstMarker, partialMarkerLength } from "./holdback.js";
import type { ParsedEvent, ReasoningMarkers } from "./types.js";

/** A piece of the reply that the splitter has classed as reasoning or as content. */
export type ReasoningEvent = Extract<ParsedEvent, { readonly type: "content" | "reasoning" }>;

/** Settings for a {@link ReasoningSplitter}. */
export interface ReasoningSplitterOptions {
  /**
   * Whether the reply starts inside a reasoning block, because the prompt already opened it, as some chat templates
   * do. Then everything up to the first closing marker is reasoning, and an opening marker the model repeats at the
   * start is dropped. Defaults to false.
   */
  readonly startsInside?: boolean;
  /**
   * Markers that also end the block and start the content, such as the format's tool-call opener. A small model
   * sometimes starts its call without closing its reasoning; the marker and what follows it are then content, so
   * the call still reaches the parser. Defaults to none.
   */
  readonly endsAt?: readonly string[];
}

// The states run start → reasoning → after-block → content, and start may skip either middle state:
// a reply with no block goes from start straight to content, and a bare closing marker from start to after-block.
type ReasoningState =
  | "start" // only whitespace or a possible marker seen so far
  | "reasoning" // inside the leading block
  | "after-block" // after the block, skipping the whitespace that follows it
  | "content"; // everything else is content, unchanged

/**
 * Splits a leading reasoning block off a streamed reply. Reasoning is trimmed of the whitespace around it, as is the
 * start of the content after the block. A reply that ends inside the block is all reasoning, whatever the finish
 * reason. Give `endsAt` the format's tool-call opener, so a call written before the block closes still reaches the
 * parser. A closing marker at the very start, with no opening one, is an empty block, as Qwen3 and SmolLM3 sometimes
 * write. One splitter reads one reply: after `end`, it throws.
 */
export class ReasoningSplitter {
  readonly #markers: ReasoningMarkers;
  readonly #startsInside: boolean;
  // The markers that end the block: the closing marker first, then `endsAt`.
  readonly #enders: readonly string[];
  #state: ReasoningState = "start";
  // Text held back until a later delta settles it. In `start` it is all the text so far; in `reasoning` it is a tail
  // that may still become an ending marker, with the whitespace before it, which is trimmed if the block ends there.
  #pending = "";
  #reasoningStarted = false;
  #ended = false;

  /** Throws a `RangeError` for an empty marker, or for a marker that occurs inside another. */
  constructor(markers: ReasoningMarkers, options: ReasoningSplitterOptions = {}) {
    this.#enders = [markers.close, ...(options.endsAt ?? [])];
    assertStreamableMarkers([markers.open, ...this.#enders]);
    this.#markers = markers;
    this.#startsInside = options.startsInside === true;
  }

  /** Reads one delta and returns the reasoning and content it settles. */
  push(delta: string): ReasoningEvent[] {
    this.#assertNotEnded();
    const events: ReasoningEvent[] = [];
    this.#read(delta, events);
    return events;
  }

  /** Ends the reply and returns whatever is still held back. */
  end(): ReasoningEvent[] {
    this.#assertNotEnded();
    this.#ended = true;
    const held = this.#pending;
    this.#pending = "";
    if (this.#state === "reasoning" || (this.#state === "start" && this.#startsInside)) {
      const events: ReasoningEvent[] = [];
      this.#emitReasoning(held.trimEnd(), events);
      return events;
    }
    return held === "" ? [] : [{ type: "content", text: held }];
  }

  #assertNotEnded(): void {
    if (this.#ended) {
      throw new Error("ReasoningSplitter has already ended its reply; make a new one for the next reply");
    }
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
    if (this.#startsInside) {
      this.#state = "reasoning";
      this.#readReasoning(text, events);
      return;
    }
    this.#state = "content";
    events.push({ type: "content", text });
  }

  #readReasoning(delta: string, events: ReasoningEvent[]): void {
    const text = this.#pending + delta;
    const ender = findFirstMarker(text, this.#enders);
    if (ender !== undefined) {
      this.#pending = "";
      this.#emitReasoning(text.slice(0, ender.index).trimEnd(), events);
      this.#state = "after-block";
      // The closing marker is dropped; any other ender begins the content.
      const contentStart = ender.marker === this.#markers.close ? ender.index + ender.marker.length : ender.index;
      this.#readAfterBlock(text.slice(contentStart), events);
      return;
    }
    let cut = text.length - partialMarkerLength(text, this.#enders);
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
