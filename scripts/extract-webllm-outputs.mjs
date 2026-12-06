// Copies the raw model outputs that buildanagent's in-browser tool-calling spike recorded into a test fixture, so the
// streaming parser is tested on real text. Run it with the path of a buildanagent checkout:
//   node scripts/extract-webllm-outputs.mjs ../buildanagent
// It keeps each distinct output once, in the order the recordings hold them: every hard case (a `<tool_call>` opener,
// or a closing `</think>` with no opening one), plus up to 12 other outputs per model. Each entry carries the model,
// its revision, the engine and the date.
// The recordings are read from the last commit on buildanagent's main branch that changed them, not from the working
// tree, so the fixture's link names exactly the commit its outputs came from.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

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

// The cases the parser most often gets wrong: a `<tool_call>` opener, or a closing `</think>` with no opening one.
function isHardCase(raw) {
  return raw.includes("<tool_call>") || (raw.includes("</think>") && !raw.includes("<think>"));
}

// The engine that ran the model, with its version, as the spike's records name them.
function engineOf(record) {
  const runtime = record.cell.runtime;
  if (runtime === "webllm") return `@mlc-ai/web-llm ${record.versions["@mlc-ai/web-llm"]}`;
  if (runtime === "transformers") return `@huggingface/transformers ${record.versions["@huggingface/transformers"]}`;
  throw new Error(`unknown runtime ${runtime} in ${record.key}`);
}

function readAtCommit(checkout, commit, file) {
  return execFileSync("git", ["-C", checkout, "show", `${commit}:${RUN_DIR}/${file}`], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
}

function collectOutputs(checkout, commit) {
  const seen = new Set();
  const ordinaryPerModel = new Map();
  const outputs = [];
  for (const file of FILES) {
    for (const line of readAtCommit(checkout, commit, file).split("\n")) {
      if (line === "") continue;
      const record = JSON.parse(line);
      for (const exchange of record.exchanges ?? []) {
        const raw = exchange.raw;
        if (typeof raw !== "string" || raw === "" || seen.has(raw)) continue;
        if (!isHardCase(raw)) {
          const ordinary = ordinaryPerModel.get(record.cell.model) ?? 0;
          if (ordinary >= PER_MODEL) continue;
          ordinaryPerModel.set(record.cell.model, ordinary + 1);
        }
        seen.add(raw);
        outputs.push({
          model: record.model.repository,
          revision: record.model.revision,
          engine: engineOf(record),
          date: record.startedAt,
          source: `${file} ${record.key}`,
          raw,
        });
      }
    }
  }
  return outputs;
}

// The last commit on buildanagent's main branch that changed the recordings. Fetch origin first if it may be stale.
function recordingsCommit(checkout) {
  return execFileSync("git", ["-C", checkout, "log", "-1", "--format=%H", "origin/main", "--", RUN_DIR], {
    encoding: "utf8",
  }).trim();
}

const checkout = process.argv[2];
if (checkout === undefined) {
  console.error("usage: node scripts/extract-webllm-outputs.mjs <buildanagent checkout>");
  process.exit(1);
}
const commit = recordingsCommit(checkout);
const outputs = collectOutputs(checkout, commit);
const fixture = {
  source: `https://github.com/laudebugs/buildanagent/tree/${commit}/${RUN_DIR}`,
  licence: "CC-BY-4.0, by the buildanagent authors; see test/fixtures/README.md",
  outputs,
};
writeFileSync(OUTPUT, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(`wrote ${outputs.length} outputs from ${new Set(outputs.map((output) => output.model)).size} models`);
