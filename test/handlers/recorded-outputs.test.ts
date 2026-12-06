// The holdback and the reasoning splitter on real model outputs, which buildanagent's WebLLM spike recorded; see
// test/fixtures/README.md for their source and licence.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MarkerHoldback, ReasoningSplitter } from "../../src/index.js";
import { deltasOf, joinEvents, type TextEvent } from "./streaming.js";

interface RecordedOutput {
  readonly model: string;
  readonly source: string;
  readonly raw: string;
}

const fixture = JSON.parse(readFileSync(new URL("../fixtures/webllm-spike-outputs.json", import.meta.url), "utf8")) as {
  readonly outputs: readonly RecordedOutput[];
};

// The two stages a handler runs: split off the reasoning block, then look for tool-call openers in the content.
function read(deltas: readonly string[]): TextEvent[] {
  const splitter = new ReasoningSplitter({ open: "<think>", close: "</think>" });
  const holdback = new MarkerHoldback(["<tool_call>", "</tool_call>"]);
  const events: TextEvent[] = [];
  const feedContent = (text: string) => {
    let result = holdback.push(text);
    for (;;) {
      if (result.released !== "") events.push({ type: "content", text: result.released });
      if (result.found === undefined) return;
      events.push({ type: "marker", text: result.found.marker });
      result = holdback.push(result.found.after);
    }
  };
  const route = (event: TextEvent) => (event.type === "content" ? feedContent(event.text) : events.push(event));
  for (const delta of deltas) splitter.push(delta).forEach(route);
  splitter.end().forEach(route);
  const rest = holdback.flush();
  if (rest !== "") events.push({ type: "content", text: rest });
  return joinEvents(events);
}

describe("recorded WebLLM outputs", () => {
  it("holds enough real outputs to be worth testing", () => {
    expect(fixture.outputs.length).toBeGreaterThan(100);
    expect(fixture.outputs.filter((output) => output.raw.includes("<tool_call>")).length).toBeGreaterThan(20);
  });

  it.each([1, 3, 17])("gives the same events in deltas of %i as fed whole, for every output", (size) => {
    for (const output of fixture.outputs) {
      expect(read(deltasOf(output.raw, size)), `${output.model}: ${output.source}`).toEqual(read([output.raw]));
    }
  });
});
