// Spike: run the same raw prompts through each CPU engine, twice, with greedy decoding.
// Usage: node compare.mjs [--engines node-llama-cpp,llama-server,transformers.js] [--models id,...]
//          [--server-bin path] [--models-dir dir] [--out results.json] [--max-tokens 96]
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { llamaServer, nodeLlamaCpp, renderPrompts, transformersJs } from "./engines.mjs";
import { CASES, MODELS } from "./models.mjs";

const { values: args } = parseArgs({
  options: {
    engines: { type: "string", default: "node-llama-cpp,llama-server,transformers.js" },
    models: { type: "string", default: MODELS.map((m) => m.id).join(",") },
    "server-bin": { type: "string", default: "llama-server" },
    "models-dir": { type: "string", default: resolve(".models") },
    out: { type: "string", default: resolve("results", "local.json") },
    "max-tokens": { type: "string", default: "96" },
  },
});

const maxTokens = Number(args["max-tokens"]);
const modelsDir = resolve(args["models-dir"]);
const onnxCache = join(modelsDir, "onnx");
mkdirSync(modelsDir, { recursive: true });
const wanted = args.models.split(",");
const unknownModels = wanted.filter((id) => !MODELS.some((m) => m.id === id));
if (unknownModels.length > 0) throw new Error(`unknown --models: ${unknownModels.join(", ")}`);
const models = MODELS.filter((m) => wanted.includes(m.id));

const sha256 = async (path) => {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
};

/** Downloads a pinned GGUF once, checks its hash and reports how long the download took. */
async function fetchGguf(gguf) {
  const path = join(modelsDir, gguf.file);
  if (existsSync(path) && (await sha256(path)) === gguf.sha256) return { path, downloadMs: 0, cached: true };
  const url = `https://huggingface.co/${gguf.repo}/resolve/${gguf.revision}/${gguf.file}`;
  const t0 = performance.now();
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
  await pipeline(Readable.fromWeb(r.body), createWriteStream(path));
  const downloadMs = performance.now() - t0;
  const got = await sha256(path);
  if (got !== gguf.sha256) throw new Error(`${gguf.file}: sha256 ${got}, expected ${gguf.sha256}`);
  return { path, downloadMs, cached: false };
}

const factories = {
  "node-llama-cpp": () => nodeLlamaCpp(),
  "llama-server": () => llamaServer(args["server-bin"]),
  "transformers.js": () => transformersJs(onnxCache),
};

// Checked before any model loads, so a typo cannot end a long run halfway with nothing written.
const engineNames = args.engines.split(",");
const unknownEngines = engineNames.filter((name) => !(name in factories));
if (unknownEngines.length > 0) throw new Error(`unknown --engines: ${unknownEngines.join(", ")}`);

const results = {
  date: new Date().toISOString(),
  host: { node: process.version, cpus: cpus().length, cpu: cpus()[0]?.model, memGb: Math.round(totalmem() / 1e9) },
  maxTokens,
  models: [],
};

// Each case runs this many times; identical text across the runs is the determinism check.
const RUNS_PER_CASE = 2;

for (const model of models) {
  const prompts = await renderPrompts(model.onnx, model.templateArgs, CASES, onnxCache);
  const gguf = await fetchGguf(model.gguf);
  // Only the file name is recorded: the local path means nothing on another machine.
  const download = { file: basename(gguf.path), downloadMs: Math.round(gguf.downloadMs), cached: gguf.cached };
  const entry = { id: model.id, licence: model.licence, download, prompts, engines: [] };
  results.models.push(entry);
  for (const engineName of engineNames) {
    const engine = await factories[engineName]();
    const row = { engine: engineName, info: engine.info };
    // Transformers.js loads from a Hugging Face repo and revision; the llama.cpp engines load the local GGUF.
    const modelSource = engineName === "transformers.js" ? model.onnx : gguf.path;
    let loaded;
    try {
      loaded = await engine.load(modelSource);
      row.loadMs = Math.round(loaded.loadMs);
      row.cases = [];
      for (const prompt of prompts) row.cases.push(await measureCase(loaded, prompt));
    } catch (error) {
      // The first line of a stack is the message, which summarise() prints.
      row.error = String(error?.stack ?? error);
    } finally {
      // Each close is attempted even if the other fails; a failure is recorded, not thrown, so the run goes on.
      for (const close of [() => loaded?.close(), () => engine.close()]) {
        try {
          await close();
        } catch (error) {
          row.closeError = String(error?.stack ?? error);
        }
      }
    }
    entry.engines.push(row);
    console.log(summarise(model.id, row));
  }
}

/** Runs one case RUNS_PER_CASE times and records the outputs, timings and the prompt the engine ran. */
async function measureCase(loaded, prompt) {
  const promptTokenIds = Array.from(await loaded.promptTokens(prompt.text));
  const runs = [];
  for (let i = 0; i < RUNS_PER_CASE; i++) runs.push(await loaded.generate(prompt.text, maxTokens));
  // Timed on the last run, after the first has warmed the engine. The time covers prompt processing and
  // generation together (no prompt cache), so this is end-to-end throughput, not decode speed.
  const last = runs.at(-1);
  return {
    id: prompt.id,
    promptTokens: promptTokenIds.length,
    promptTokenIds,
    identical: runs.every((r) => r.text === runs[0].text),
    endToEndTokensPerSecond: last.ms > 0 ? Number((last.tokens / (last.ms / 1000)).toFixed(1)) : null,
    runs: runs.map((r) => ({
      text: r.text,
      tokens: r.tokens,
      promptEvaluated: r.promptEvaluated,
      ms: Math.round(r.ms),
    })),
  };
}

mkdirSync(dirname(resolve(args.out)), { recursive: true });
writeFileSync(args.out, `${JSON.stringify(results, null, 2)}\n`);
console.log(`wrote ${args.out}`);

function summarise(modelId, row) {
  if (row.error) return `${modelId} ${row.engine}: ERROR ${row.error.split("\n")[0]}`;
  const cases = row.cases
    .map(
      (c) =>
        `${c.id}: ${c.identical ? "same" : "DIFFERENT"}, ${c.endToEndTokensPerSecond} tok/s end to end, prompt ${c.runs[0].promptEvaluated}, ${JSON.stringify(c.runs[0].text.slice(0, 80))}`,
    )
    .join(" | ");
  return `${modelId} ${row.engine}: load ${row.loadMs} ms | ${cases}`;
}
