// Streamed text arrives in arbitrary pieces, so a marker such as `<tool_call>` can be split across two deltas. Text
// that could still turn into a marker is held back until the next delta settles it, so no part of a marker ever
// reaches the caller as content.

/**
 * The length of the longest tail of `text` that is a proper prefix of one of `markers`: the part of `text` that a
 * later delta could still complete into a marker.
 */
export function partialMarkerLength(text: string, markers: readonly string[]): number {
  let longest = 0;
  for (const marker of markers) {
    const limit = Math.min(marker.length - 1, text.length);
    for (let length = limit; length > longest; length--) {
      if (text.endsWith(marker.slice(0, length))) {
        longest = length;
        break;
      }
    }
  }
  return longest;
}

/** A marker found in the text, and the text that follows it. */
export interface FoundMarker {
  readonly marker: string;
  readonly after: string;
}

/** What one `push` settled: text that is not part of any marker, and the first marker found, if any. */
export interface HoldbackResult {
  /** Text before the marker, or all settled text when no marker was found. */
  readonly released: string;
  readonly found?: FoundMarker;
}

/**
 * Finds the first of a set of markers in streamed text. Text that cannot become a marker is released at once; a tail
 * that could is held back until a later delta completes or rules out the marker.
 */
export class MarkerHoldback {
  readonly #markers: readonly string[];
  #held = "";

  constructor(markers: readonly string[]) {
    if (markers.length === 0 || markers.some((marker) => marker === "")) {
      throw new RangeError("MarkerHoldback needs at least one marker, and no marker may be empty");
    }
    this.#markers = markers;
  }

  /**
   * Adds a delta. When a marker is complete, returns the text before it as `released` and the rest of the buffer as
   * `found.after`; the holdback is then empty, so the caller decides what to feed it next.
   */
  push(delta: string): HoldbackResult {
    const text = this.#held + delta;
    const found = this.#firstMarker(text);
    if (found !== undefined) {
      this.#held = "";
      return {
        released: text.slice(0, found.index),
        found: { marker: found.marker, after: text.slice(found.index + found.marker.length) },
      };
    }
    const heldLength = partialMarkerLength(text, this.#markers);
    this.#held = text.slice(text.length - heldLength);
    return { released: text.slice(0, text.length - heldLength) };
  }

  /** Releases whatever is still held: at the end of the reply it can no longer become a marker. */
  flush(): string {
    const held = this.#held;
    this.#held = "";
    return held;
  }

  // The earliest marker wins; at the same position the longest does, so `<tool_call>` beats a `<tool` marker.
  #firstMarker(text: string): { marker: string; index: number } | undefined {
    let first: { marker: string; index: number } | undefined;
    for (const marker of this.#markers) {
      const index = text.indexOf(marker);
      if (index === -1) continue;
      if (
        first === undefined ||
        index < first.index ||
        (index === first.index && marker.length > first.marker.length)
      ) {
        first = { marker, index };
      }
    }
    return first;
  }
}
