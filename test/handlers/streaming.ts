// Helpers for checking that a streaming reader gives the same result however its input is split into deltas.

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

/** Every way to cut `text` into two pieces, and into three when the text is short enough to try them all. */
export function allSplits(text: string): string[][] {
  const splits: string[][] = [];
  for (let first = 0; first <= text.length; first++) {
    splits.push([text.slice(0, first), text.slice(first)]);
  }
  if (text.length <= 40) {
    for (let first = 1; first < text.length; first++) {
      for (let second = first + 1; second < text.length; second++) {
        splits.push([text.slice(0, first), text.slice(first, second), text.slice(second)]);
      }
    }
  }
  return splits;
}

/** Cuts `text` into deltas of `size` UTF-16 units, as an engine's byte-level tokens can split a character. */
export function deltasOf(text: string, size: number): string[] {
  const deltas: string[] = [];
  for (let start = 0; start < text.length; start += size) {
    deltas.push(text.slice(start, start + size));
  }
  return deltas;
}
