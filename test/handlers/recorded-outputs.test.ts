// The holdback and the reasoning splitter on real model outputs, which buildanagent's in-browser tool-calling spike
// recorded; see test/fixtures/README.md for their source and licence.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MarkerHoldback, ReasoningSplitter } from "../../src/index.js";
import { deltasOf, feedHoldback, flushHoldback, joinEvents, type TextEvent } from "./streaming.js";

interface RecordedOutput {
  readonly model: string;
  readonly revision: string;
  readonly engine: string;
  readonly date: string;
  readonly source: string;
  readonly raw: string;
}

const fixture = JSON.parse(readFileSync(new URL("../fixtures/webllm-spike-outputs.json", import.meta.url), "utf8")) as {
  readonly outputs: readonly RecordedOutput[];
};

const TOOL_CALL = "<tool_call>";

// The two stages a handler runs: split off the reasoning block, then look for tool-call markers in the content.
function read(deltas: readonly string[]): TextEvent[] {
  const splitter = new ReasoningSplitter({ open: "<think>", close: "</think>" }, { endsAt: [TOOL_CALL] });
  const holdback = new MarkerHoldback([TOOL_CALL, "</tool_call>"]);
  const events: TextEvent[] = [];
  const route = (event: TextEvent) => {
    if (event.type === "content") feedHoldback(holdback, event.text, events);
    else events.push(event);
  };
  for (const delta of deltas) splitter.push(delta).forEach(route);
  splitter.end().forEach(route);
  flushHoldback(holdback, events);
  return joinEvents(events);
}

// Floors that keep the fixture from shrinking unnoticed if the extraction rule changes.
const MIN_OUTPUTS = 150;
const MIN_TOOL_CALL_OUTPUTS = 40;

describe("recorded outputs", () => {
  it("holds enough real outputs to be worth testing", () => {
    expect(fixture.outputs.length).toBeGreaterThanOrEqual(MIN_OUTPUTS);
    expect(fixture.outputs.filter((output) => output.raw.includes(TOOL_CALL)).length).toBeGreaterThanOrEqual(
      MIN_TOOL_CALL_OUTPUTS,
    );
  });

  it("finds a tool-call marker in every output that writes one", () => {
    for (const output of fixture.outputs.filter((candidate) => candidate.raw.includes(TOOL_CALL))) {
      expect(read([output.raw]), output.source).toContainEqual({ type: "marker", text: TOOL_CALL });
    }
  });

  it("takes every leading reasoning block off as reasoning, never content", () => {
    const leading = fixture.outputs.filter((output) => output.raw.trimStart().startsWith("<think>"));
    expect(leading.length).toBeGreaterThan(0);
    for (const output of leading) {
      const content = read([output.raw]).filter((event) => event.type === "content");
      expect(content[0]?.text.startsWith("<think>") ?? false, output.source).toBe(false);
    }
  });

  it("reads each ended leading block's trimmed text as the reasoning", () => {
    // A block ends at its closing marker or, through endsAt, at a tool-call opener, whichever comes first.
    const blockEnd = /^\s*<think>([\s\S]*?)(?:<\/think>|<tool_call>)/;
    const ended = fixture.outputs.filter((output) => blockEnd.test(output.raw));
    expect(ended.length).toBeGreaterThan(0);
    for (const output of ended) {
      const block = blockEnd.exec(output.raw)?.[1]?.trim() ?? "";
      const reasoning = read([output.raw]).filter((event) => event.type === "reasoning");
      expect(reasoning, output.source).toEqual(block === "" ? [] : [{ type: "reasoning", text: block }]);
    }
  });

  it.each([1, 3, 17])("gives the same events in deltas of %i as fed whole, for every output", (size) => {
    for (const output of fixture.outputs) {
      expect(read(deltasOf(output.raw, size)), `${output.model}: ${output.source}`).toEqual(read([output.raw]));
    }
  });
});
