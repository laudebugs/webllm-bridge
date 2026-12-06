import { describe, expect, it } from "vitest";
import { assertStreamableMarkers, MarkerHoldback, partialMarkerLength } from "../../src/index.js";
import {
  allSplits,
  expectSameAtEverySplit,
  feedHoldback,
  flushHoldback,
  joinEvents,
  type TextEvent,
} from "./streaming.js";

const TOOL_CALL = "<tool_call>";

function read(deltas: readonly string[], markers: readonly string[] = [TOOL_CALL]): TextEvent[] {
  const holdback = new MarkerHoldback(markers);
  const events: TextEvent[] = [];
  for (const delta of deltas) feedHoldback(holdback, delta, events);
  flushHoldback(holdback, events);
  return joinEvents(events);
}

describe("partialMarkerLength", () => {
  it("measures the longest tail that a marker starts with", () => {
    expect(partialMarkerLength("Hello <tool_c", [TOOL_CALL])).toBe(7);
  });

  it("is 0 when no tail can start a marker", () => {
    expect(partialMarkerLength("Hello <x", [TOOL_CALL])).toBe(0);
  });

  it("never counts a whole marker, which is found rather than held", () => {
    expect(partialMarkerLength("<tool_call>", [TOOL_CALL])).toBe(0);
  });

  it("takes the longest tail across several markers", () => {
    expect(partialMarkerLength("abc [TOOL_CA", [TOOL_CALL, "[TOOL_CALLS]"])).toBe(8);
  });
});

describe("MarkerHoldback", () => {
  it("holds back a split opener so no part of it reaches content", () => {
    const holdback = new MarkerHoldback([TOOL_CALL]);

    const first = holdback.push("Hello <tool");
    const second = holdback.push('_call>{"name":"x"}');

    expect(first).toEqual({ released: "Hello " });
    expect(second).toEqual({ released: "", found: { marker: TOOL_CALL, after: '{"name":"x"}' } });
  });

  it("releases held text once the next delta rules the marker out", () => {
    const holdback = new MarkerHoldback([TOOL_CALL]);

    const first = holdback.push("Hello <to");
    const second = holdback.push("day>");

    expect(first.released).toBe("Hello ");
    expect(second.released).toBe("<today>");
  });

  it("releases a reply that ends mid-opener when flushed", () => {
    const holdback = new MarkerHoldback([TOOL_CALL]);

    holdback.push("Hello <tool_ca");

    expect(holdback.flush()).toBe("<tool_ca");
    expect(holdback.flush()).toBe("");
  });

  it("finds the earliest of several markers", () => {
    const holdback = new MarkerHoldback([TOOL_CALL, "[CALL]"]);

    expect(holdback.push("a [CALL] <tool_call>").found?.marker).toBe("[CALL]");
    expect(holdback.push("b <tool_call> [CALL]").found?.marker).toBe(TOOL_CALL);
  });

  it("rejects a marker that occurs inside another, since a split reply could find either", () => {
    expect(() => new MarkerHoldback(["<tool", TOOL_CALL])).toThrow('"<tool" occurs inside "<tool_call>"');
    expect(() => new MarkerHoldback(["abc", "b"])).toThrow(RangeError);
  });

  it("rejects a marker listed twice", () => {
    expect(() => assertStreamableMarkers([TOOL_CALL, TOOL_CALL])).toThrow("listed twice");
  });

  it("accepts markers that overlap without one containing the other", () => {
    expect(() => assertStreamableMarkers([TOOL_CALL, "</tool_call>", "ab", "bc"])).not.toThrow();
  });

  it("rejects an empty marker list or an empty marker", () => {
    expect(() => new MarkerHoldback([])).toThrow(RangeError);
    expect(() => new MarkerHoldback([""])).toThrow(RangeError);
  });

  it.each([
    ["a split opener", 'Hello <tool_call>{"name":"x"}'],
    ["a near miss", "Hello <today>"],
    ["a reply ending mid-opener", "Hello <tool_ca"],
    ["two calls in a row", "<tool_call>{}</tool_call>\n<tool_call>{}"],
    ["markers that overlap", "xabcab"],
  ])("gives the same events at every split of %s", (_name, text) => {
    expectSameAtEverySplit((deltas) => read(deltas, [TOOL_CALL, "</tool_call>", "ab", "bc"]), text);
  });

  it("never lets any part of an opener reach content", () => {
    for (const pieces of allSplits('Hello <tool_call>{"name":"x"}')) {
      const content = read(pieces).filter((event) => event.type === "content");
      expect(content.map((event) => event.text)).toEqual(["Hello ", '{"name":"x"}']);
    }
  });
});
