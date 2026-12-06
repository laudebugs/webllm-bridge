// Helpers for checking that a streaming reader gives the same result however its input is split into deltas.
import { expect } from "vitest";
import type { MarkerHoldback } from "../../src/index.js";

/** An event with a type and text, such as a content or reasoning event. */
export interface TextEvent {
  readonly type: string;
  readonly text: string;
}

/** Joins neighbouring events of the same type, so two splits of one reply compare equal. */
export function joinEvents(events: readonly TextEvent[]): TextEvent[] {
  const joined: { type: string; text: string }[] = [];
  for (const event of events) {
    const last = joined.at(-1);
    if (last !== undefined && last.type === event.type) {
      last.text += event.text;
    } else {
      joined.push({ type: event.type, text: event.text });
    }
  }
  return joined;
}

// Three-way splits grow with the cube of the length, so only short strings get them.
const MAX_LENGTH_FOR_THREE_WAY_SPLITS = 40;

/**
 * Every way to cut `text` into two pieces, either of which may be empty, and, for a short text, every way to cut it
 * into three non-empty pieces.
 */
export function allSplits(text: string): string[][] {
  const splits: string[][] = [];
  for (let first = 0; first <= text.length; first++) {
    splits.push([text.slice(0, first), text.slice(first)]);
  }
  if (text.length <= MAX_LENGTH_FOR_THREE_WAY_SPLITS) {
    for (let first = 1; first < text.length; first++) {
      for (let second = first + 1; second < text.length; second++) {
        splits.push([text.slice(0, first), text.slice(first, second), text.slice(second)]);
      }
    }
  }
  return splits;
}

/** Checks that `read` gives the same events for every split of `text` as for `text` fed whole. */
export function expectSameAtEverySplit(read: (deltas: readonly string[]) => TextEvent[], text: string): void {
  const whole = read([text]);
  for (const pieces of allSplits(text)) {
    expect(read(pieces), JSON.stringify(pieces)).toEqual(whole);
  }
}

/** Cuts `text` into deltas of `size` UTF-16 units, as an engine's byte-level tokens can split a character. */
export function deltasOf(text: string, size: number): string[] {
  const deltas: string[] = [];
  for (let start = 0; start < text.length; start += size) {
    deltas.push(text.slice(start, start + size));
  }
  return deltas;
}

/**
 * Feeds a delta to a holdback the way a handler would: released text becomes a content event, a found marker a
 * marker event, and the text after a marker goes back into the holdback, since it may hold another marker.
 */
export function feedHoldback(holdback: MarkerHoldback, delta: string, events: TextEvent[]): void {
  let result = holdback.push(delta);
  for (;;) {
    if (result.released !== "") events.push({ type: "content", text: result.released });
    if (result.found === undefined) return;
    events.push({ type: "marker", text: result.found.marker });
    result = holdback.push(result.found.after);
  }
}

/** Releases what a holdback still holds at the end of the reply as a content event. */
export function flushHoldback(holdback: MarkerHoldback, events: TextEvent[]): void {
  const rest = holdback.flush();
  if (rest !== "") events.push({ type: "content", text: rest });
}
