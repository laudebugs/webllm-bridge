import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { pythonRepr } from "./render.mjs";

const prompts = JSON.parse(readFileSync(new URL("./prompts.json", import.meta.url), "utf8"));

test("every special string is one token in the official tokenizer", () => {
  for (const model of prompts) {
    for (const [text, ids] of Object.entries(model.specials)) {
      assert.equal(ids.length, 1, `${model.webllmId}: ${text} is ${ids.length} tokens`);
    }
  }
});

test("Qwen3's <tool_call> is token 151657 and its tools prompt is 169 tokens, as the CPU-engine spike (spikes/cpu-engine) measured", () => {
  const qwen3 = prompts.find((model) => model.webllmId === "Qwen3-1.7B-q4f16_1-MLC");
  assert.deepEqual(qwen3.specials["<tool_call>"], [151657]);
  assert.equal(qwen3.prompts.tools.ids.length, 169);
});

test("pythonRepr prints a tool the way Python's str(dict) does", () => {
  assert.equal(
    pythonRepr({ name: "f", required: ["city"], strict: true, x: null, quote: "it's" }),
    `{'name': 'f', 'required': ['city'], 'strict': True, 'x': None, 'quote': "it's"}`,
  );
});

test("pythonRepr escapes backslashes, quotes and newlines as Python does", () => {
  assert.equal(pythonRepr("a\\b\nc"), String.raw`'a\\b\nc'`);
  assert.equal(pythonRepr("it's\na"), String.raw`"it's\na"`);
});
