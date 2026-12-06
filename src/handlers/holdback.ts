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
    // Counting down from the longest candidate, the first match is this marker's best; a tail no longer than the
    // best found so far cannot improve on it, so the loop stops there.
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

/**
 * Checks that a set of markers can be found in streamed text the same way however the text is split: no marker may
 * be empty, none may occur inside another, and none may be listed twice. If `<tool` sat beside `<tool_call>`, a
 * reply split after `<tool` would find the short marker, and the same reply fed whole would find the long one.
 */
export function assertStreamableMarkers(markers: readonly string[]): void {
  if (markers.some((marker) => marker === "")) {
    throw new RangeError("A marker may not be empty");
  }
  for (const [index, marker] of markers.entries()) {
    const container = markers.find((other, otherIndex) => otherIndex !== index && other.includes(marker));
    if (container === marker) {
      throw new RangeError(`The marker "${marker}" is listed twice`);
    }
    if (container !== undefined) {
      throw new RangeError(`The marker "${marker}" occurs inside "${container}", so a split reply could find either`);
    }
  }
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

/** Where a marker first occurs in a text. */
export interface MarkerMatch {
  readonly marker: string;
  readonly index: number;
}

/**
 * Finds the first of a set of markers in streamed text. Text that cannot become a marker is released at once; a tail
 * that could is held back until a later delta completes or rules out the marker. Because no marker occurs inside
 * another, the markers found and the text released are the same however the text is split.
 */
export class MarkerHoldback {
  readonly #markers: readonly string[];
  #held = "";

  /** Throws a `RangeError` for an empty list, an empty marker, or a marker that occurs inside another. */
  constructor(markers: readonly string[]) {
    if (markers.length === 0) {
      throw new RangeError("MarkerHoldback needs at least one marker");
    }
    assertStreamableMarkers(markers);
    this.#markers = markers;
  }

  /**
   * Adds a delta. When a marker is complete, returns the text before it as `released` and the rest of the buffer as
   * `found.after`; the holdback is then empty, so the caller decides what to feed it next.
   */
  push(delta: string): HoldbackResult {
    const text = this.#held + delta;
    const match = findFirstMarker(text, this.#markers);
    if (match !== undefined) {
      this.#held = "";
      return {
        released: text.slice(0, match.index),
        found: { marker: match.marker, after: text.slice(match.index + match.marker.length) },
      };
    }
    const heldLength = partialMarkerLength(text, this.#markers);
    this.#held = text.slice(text.length - heldLength);
    return { released: text.slice(0, text.length - heldLength) };
  }

  /**
   * Releases whatever is still held: at the end of the reply it can no longer become a marker, and since no marker
   * occurs inside another, it holds no whole one.
   */
  flush(): string {
    const held = this.#held;
    this.#held = "";
    return held;
  }
}

/**
 * The marker that occurs first in `text`, if any. For markers that pass {@link assertStreamableMarkers}, two never
 * start at the same index, so the first is unambiguous.
 */
export function findFirstMarker(text: string, markers: readonly string[]): MarkerMatch | undefined {
  let first: MarkerMatch | undefined;
  for (const marker of markers) {
    const index = text.indexOf(marker);
    if (index !== -1 && (first === undefined || index < first.index)) {
      first = { marker, index };
    }
  }
  return first;
}
