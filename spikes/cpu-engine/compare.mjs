// S3 spike: run the same raw prompts through each CPU engine, twice, with greedy decoding.
// Usage: node compare.mjs [--engines node-llama-cpp,llama-server,transformers.js] [--models id,...]
//          [--server-bin path] [--models-dir dir] [--out results.json] [--max-tokens 96]
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { join, resolve } from "node:path";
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
const wanted = new Set(args.models.split(","));
const models = MODELS.filter((m) => wanted.has(m.id));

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

const results = {
  date: new Date().toISOString(),
  host: { node: process.version, cpus: cpus().length, cpu: cpus()[0]?.model, memGb: Math.round(totalmem() / 1e9) },
  maxTokens,
  models: [],
};

for (const model of models) {
  const prompts = await renderPrompts(model.onnx, model.templateArgs, CASES, onnxCache);
  const gguf = await fetchGguf(model.gguf);
  const entry = { id: model.id, licence: model.licence, download: gguf, prompts, engines: [] };
  results.models.push(entry);
  for (const engineName of args.engines.split(",")) {
    const engine = await factories[engineName]();
    const row = { engine: engineName, info: engine.info };
    try {
      const loaded = await engine.load(engineName === "transformers.js" ? model.onnx : gguf.path);
      row.loadMs = Math.round(loaded.loadMs);
      row.cases = [];
      for (const prompt of prompts) {
        const promptTokens = await loaded.promptTokens(prompt.text);
        const runs = [];
        for (let i = 0; i < 2; i++) runs.push(await loaded.generate(prompt.text, maxTokens));
        row.cases.push({
          id: prompt.id,
          promptTokens: promptTokens.length,
          promptTokenIds: Array.from(promptTokens),
          identical: runs[0].text === runs[1].text,
          tokensPerSecond: Number((runs[1].tokens / (runs[1].ms / 1000)).toFixed(1)),
          runs: runs.map((r) => ({ text: r.text, tokens: r.tokens, ms: Math.round(r.ms) })),
        });
      }
      await loaded.close();
    } catch (error) {
      row.error = String(error?.stack ?? error);
    } finally {
      await engine.close();
    }
    entry.engines.push(row);
    console.log(summarise(model.id, row));
  }
}

mkdirSync(resolve(args.out, ".."), { recursive: true });
writeFileSync(args.out, `${JSON.stringify(results, null, 2)}\n`);
console.log(`wrote ${args.out}`);

function summarise(modelId, row) {
  if (row.error) return `${modelId} ${row.engine}: ERROR ${row.error.split("\n")[0]}`;
  const cases = row.cases
    .map(
      (c) =>
        `${c.id}: ${c.identical ? "same" : "DIFFERENT"}, ${c.tokensPerSecond} tok/s, ${JSON.stringify(c.runs[0].text.slice(0, 80))}`,
    )
    .join(" | ");
  return `${modelId} ${row.engine}: load ${row.loadMs} ms | ${cases}`;
}
