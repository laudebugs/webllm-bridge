// Runs once before the real-model suite: fetches and verifies every pinned file, so a bad hash or a failed download
// stops the run before any model loads.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { ensureLlamaServer, ensureModel, readPins } from "./model-store.js";

/** What the suite's test files read with `inject("realModels")`. */
export interface RealModelsContext {
  readonly serverBin: string;
  readonly llamaCppBuildTag: string;
  /** The line of `llama-server --version` output that names the version, kept as printed. */
  readonly llamaCppVersion: string;
  /** The local GGUF path of each pinned model, keyed by model id. */
  readonly modelPaths: Readonly<Record<string, string>>;
}

declare module "vitest" {
  export interface ProvidedContext {
    realModels: RealModelsContext;
  }
}

const DEFAULT_CACHE_DIR = join(import.meta.dirname, "..", "..", ".cache", "real-models");

export default async function setup(project: TestProject): Promise<void> {
  const cacheDir = process.env.REAL_MODELS_CACHE || DEFAULT_CACHE_DIR;
  const pins = readPins();
  const started = performance.now();
  const serverBin = await ensureLlamaServer(pins, cacheDir);
  const paths = await Promise.all(pins.models.map((model) => ensureModel(model, cacheDir)));
  // Logged so a CI run shows the download part of the job's fixed cost.
  console.log(
    `real-models: fetched and verified the pinned files in ${((performance.now() - started) / 1000).toFixed(1)} s`,
  );
  const modelPaths = Object.fromEntries(pins.models.map((model, index) => [model.id, paths[index] as string]));
  project.provide("realModels", {
    serverBin,
    llamaCppBuildTag: pins.llamaCpp.buildTag,
    llamaCppVersion: readServerVersion(serverBin),
    modelPaths,
  });
}

function readServerVersion(serverBin: string): string {
  // An allowlisted environment, as for the server itself: the binary needs nothing from ours.
  const run = spawnSync(serverBin, ["--version"], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", LANG: "C.UTF-8" },
  });
  const output = `${run.stdout}${run.stderr}`;
  const line = output.split("\n").find((text) => /\bversion\b/i.test(text));
  if (line === undefined) {
    throw new Error(`llama-server --version printed no version line: ${output || run.error?.message}`);
  }
  return line.trim();
}
