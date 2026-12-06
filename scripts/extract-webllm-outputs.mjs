// Copies the raw model outputs that buildanagent's WebLLM tool-calling spike recorded into a test fixture, so the
// streaming parser is tested on real text. Run it with the path of a buildanagent checkout:
//   node scripts/extract-webllm-outputs.mjs ../buildanagent
// It keeps each distinct output once, in the order the recordings hold them: at most PER_MODEL per model, plus every
// output that holds a `<tool_call>` opener or a closing `</think>` with no opening one, the cases the parser most
// often gets wrong.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const RUN_DIR = "docs/research/book/tool-calling-spike-run";
const FILES = [
  "results.jsonl",
  "results-hermes-check.jsonl",
  "results-native-formats-check.jsonl",
  "results-more-models.jsonl",
  "results-smollm3-full.jsonl",
];
const PER_MODEL = 12;
const OUTPUT = new URL("../test/fixtures/webllm-spike-outputs.json", import.meta.url);

const checkout = process.argv[2];
if (checkout === undefined) {
  console.error("usage: node scripts/extract-webllm-outputs.mjs <buildanagent checkout>");
  process.exit(1);
}
// The last commit that changed the recordings, so the link names a commit on buildanagent's main branch.
const commit = execFileSync("git", ["-C", checkout, "log", "-1", "--format=%H", "--", RUN_DIR], {
  encoding: "utf8",
}).trim();

function isHardCase(raw) {
  return raw.includes("<tool_call>") || (raw.includes("</think>") && !raw.includes("<think>"));
}

const seen = new Set();
const perModel = new Map();
const outputs = [];
for (const file of FILES) {
  const lines = readFileSync(join(checkout, RUN_DIR, file), "utf8").split("\n").filter(Boolean);
  for (const line of lines) {
    const record = JSON.parse(line);
    const model = record.cell.model;
    for (const exchange of record.exchanges ?? []) {
      const raw = exchange.raw;
      if (typeof raw !== "string" || raw === "" || seen.has(raw)) continue;
      const count = perModel.get(model) ?? 0;
      if (count >= PER_MODEL && !isHardCase(raw)) continue;
      seen.add(raw);
      perModel.set(model, count + 1);
      outputs.push({ model, source: `${file} ${record.key}`, raw });
    }
  }
}

const fixture = {
  source: `https://github.com/laudebugs/buildanagent/tree/${commit}/${RUN_DIR}`,
  licence: "CC-BY-4.0, by the buildanagent authors; see test/fixtures/README.md",
  outputs,
};
writeFileSync(OUTPUT, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(`wrote ${outputs.length} outputs from ${perModel.size} models`);
