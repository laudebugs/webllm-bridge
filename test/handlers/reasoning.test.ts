import { describe, expect, it } from "vitest";
import { type ReasoningMarkers, ReasoningSplitter, type ReasoningSplitterOptions } from "../../src/index.js";
import { expectSameAtEverySplit, joinEvents, type TextEvent } from "./streaming.js";

const THINK: ReasoningMarkers = { open: "<think>", close: "</think>" };

function split(deltas: readonly string[], options?: ReasoningSplitterOptions): TextEvent[] {
  const splitter = new ReasoningSplitter(THINK, options);
  const events = deltas.flatMap((delta) => splitter.push(delta));
  return joinEvents([...events, ...splitter.end()]);
}

describe("ReasoningSplitter", () => {
  it("splits a leading block into reasoning and the rest into content, trimming around the block", () => {
    expect(split(["<think>\nI should call it.\n</think>\n\nThe answer."])).toEqual([
      { type: "reasoning", text: "I should call it." },
      { type: "content", text: "The answer." },
    ]);
  });

  it("drops an empty block, as Qwen3 writes with thinking off", () => {
    expect(split(["<think>\n\n</think>\n\nHi"])).toEqual([{ type: "content", text: "Hi" }]);
  });

  it("treats a closing marker at the very start as an empty block, not content", () => {
    expect(split(["</think>\nHi"])).toEqual([{ type: "content", text: "Hi" }]);
  });

  it("makes an unclosed block at a length stop all reasoning", () => {
    expect(split(["<think>\nStill thinking about </thi"])).toEqual([
      { type: "reasoning", text: "Still thinking about </thi" },
    ]);
  });

  it("passes a reply with no block through unchanged", () => {
    expect(split(["  Hello </think> there"])).toEqual([{ type: "content", text: "  Hello </think> there" }]);
  });

  it("leaves a second block in the reply as content", () => {
    expect(split(["<think>a</think>b<think>c</think>"])).toEqual([
      { type: "reasoning", text: "a" },
      { type: "content", text: "b<think>c</think>" },
    ]);
  });

  it("releases a reply that is only a partial marker as content", () => {
    expect(split(["\n<thi"])).toEqual([{ type: "content", text: "\n<thi" }]);
  });

  it("reads everything up to the first closing marker as reasoning when the reply starts inside a block", () => {
    expect(split(["I need the weather.\n</think>\n\nIt is sunny."], { startsInside: true })).toEqual([
      { type: "reasoning", text: "I need the weather." },
      { type: "content", text: "It is sunny." },
    ]);
  });

  it("ends an unclosed block at an endsAt marker, which starts the content", () => {
    expect(split(["<think>I will call it\n<tool_call>{}"], { endsAt: ["<tool_call>"] })).toEqual([
      { type: "reasoning", text: "I will call it" },
      { type: "content", text: "<tool_call>{}" },
    ]);
  });

  it("drops an opening marker the model repeats when the reply starts inside the block", () => {
    expect(split(["<think>Let me check</think>Answer"], { startsInside: true })).toEqual([
      { type: "reasoning", text: "Let me check" },
      { type: "content", text: "Answer" },
    ]);
  });

  it("makes a reply that starts inside the block and never closes it all reasoning", () => {
    expect(split(["  Still going"], { startsInside: true })).toEqual([{ type: "reasoning", text: "Still going" }]);
  });

  it("rejects markers whose opening and closing strings are the same", () => {
    expect(() => new ReasoningSplitter({ open: "|", close: "|" })).toThrow("listed twice");
  });

  it("throws when pushed to after the reply ended", () => {
    const splitter = new ReasoningSplitter(THINK);
    splitter.end();

    expect(() => splitter.push("<think>")).toThrow("already ended");
    expect(() => splitter.end()).toThrow("already ended");
  });

  it("streams reasoning before the block closes", () => {
    const splitter = new ReasoningSplitter(THINK);

    expect(splitter.push("<think>first ")).toEqual([{ type: "reasoning", text: "first" }]);
    expect(splitter.push("second")).toEqual([{ type: "reasoning", text: " second" }]);
  });

  it("works with other markers, such as Gemma 4's", () => {
    const splitter = new ReasoningSplitter({ open: "<|think|>", close: "<|/think|>" });

    const events = [...splitter.push("<|think|>plan<|/think|>done"), ...splitter.end()];

    expect(joinEvents(events)).toEqual([
      { type: "reasoning", text: "plan" },
      { type: "content", text: "done" },
    ]);
  });

  it("rejects empty markers, and an endsAt marker that occurs inside another", () => {
    expect(() => new ReasoningSplitter({ open: "", close: "</think>" })).toThrow(RangeError);
    expect(() => new ReasoningSplitter(THINK, { endsAt: ["</think"] })).toThrow(RangeError);
  });

  it.each([
    ["a closed block", "<think>\nWhy\n</think>\n\nAnswer"],
    ["a closing marker at the start", "</think>\nAnswer"],
    ["an unclosed block", "<think>\nStill going </thi"],
    ["no block", " Hello <thank> you"],
    ["whitespace inside the block", "<think> a \n b </think> c "],
  ])("gives the same events at every split of %s", (_name, text) => {
    expectSameAtEverySplit((deltas) => split(deltas), text);
  });

  it.each([
    ["a call in an unclosed block", "<think>I will call it <tool_call>{}"],
    ["a call after a closed block", "<think>a</think><tool_call>{}"],
  ])("gives the same events at every split of %s with endsAt", (_name, text) => {
    expectSameAtEverySplit((deltas) => split(deltas, { endsAt: ["<tool_call>"] }), text);
  });

  it.each([
    ["a reply that starts inside the block", "Why\n</think>\nAnswer"],
    ["a repeated opening marker", " <think>Why</think>Answer"],
  ])("gives the same events at every split of %s when the reply starts inside", (_name, text) => {
    expectSameAtEverySplit((deltas) => split(deltas, { startsInside: true }), text);
  });
});
