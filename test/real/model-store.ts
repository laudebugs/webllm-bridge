// Downloads the pinned llama-server build and model files, and refuses any file whose SHA-256 differs from the pin.
// Files are kept under a cache folder between local runs; CI starts each job with an empty one. A cached archive or
// model is hashed again before use, so a corrupted or swapped file fails the same way a bad download does. The
// unpacked llama.cpp folder is trusted once its archive matches, and its name carries the archive's hash.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";

/** A pinned file: what to fetch and the bytes it must hash to. */
interface PinnedFile {
  readonly file: string;
  readonly sha256: string;
}

/** One model the CPU tier runs, pinned to a Hugging Face commit. */
export interface PinnedModel extends PinnedFile {
  readonly id: string;
  /** The model family, which names the fixture folder its recorded outputs go in. */
  readonly family: string;
  /** Recorded so a reviewer can check the licence before a model joins the set. */
  readonly licence: string;
  readonly repo: string;
  readonly revision: string;
}

/** The pins in `models.json`. */
export interface ModelPins {
  readonly llamaCpp: {
    readonly buildTag: string;
    /**
     * Keyed by `<platform>-<arch>` as Node names them, such as `linux-x64`. Each tarball's `bytes` is recorded for
     * reviewers of a pin update; only the hash is checked.
     */
    readonly tarballs: Readonly<Record<string, PinnedFile & { readonly bytes: number }>>;
  };
  readonly models: readonly PinnedModel[];
}

export function readPins(): ModelPins {
  return JSON.parse(readFileSync(new URL("./models.json", import.meta.url), "utf8")) as ModelPins;
}

/**
 * Downloads the pinned llama.cpp build for this machine unless a copy with the pinned hash is cached, unpacks it
 * unless it is already unpacked, and returns the path of its `llama-server` binary.
 */
export async function ensureLlamaServer(pins: ModelPins, cacheDir: string): Promise<string> {
  const { buildTag, tarballs } = pins.llamaCpp;
  const platform = `${process.platform}-${process.arch}`;
  const tarball = tarballs[platform];
  if (tarball === undefined) {
    throw new Error(
      `No llama.cpp ${buildTag} tarball is pinned for ${platform}; models.json pins ${Object.keys(tarballs).join(", ")}`,
    );
  }
  const url = `https://github.com/ggml-org/llama.cpp/releases/download/${buildTag}/${tarball.file}`;
  const archive = await ensureFile(url, tarball, cacheDir);
  // Keyed on the archive's hash, so a changed pin never reuses a folder unpacked from an older archive.
  const unpackDir = join(cacheDir, `llama-${buildTag}-${platform}-${tarball.sha256.slice(0, 12)}`);
  // Every tarball of a build unpacks to one folder named after the build tag.
  const serverBin = join(unpackDir, `llama-${buildTag}`, "llama-server");
  if (existsSync(serverBin)) {
    return serverBin;
  }
  rmSync(unpackDir, { recursive: true, force: true });
  mkdirSync(unpackDir, { recursive: true });
  const untar = spawnSync("tar", ["xzf", archive, "-C", unpackDir], { encoding: "utf8" });
  if (untar.status !== 0) {
    throw new Error(`Could not unpack ${tarball.file}: ${untar.stderr || untar.error?.message}`);
  }
  if (!existsSync(serverBin)) {
    throw new Error(`${tarball.file} has no llama-server at ${serverBin}`);
  }
  return serverBin;
}

/** Downloads a model's GGUF file unless a copy with the pinned hash is cached, and returns its path. */
export function ensureModel(model: PinnedModel, cacheDir: string): Promise<string> {
  const url = `https://huggingface.co/${model.repo}/resolve/${model.revision}/${model.file}`;
  return ensureFile(url, model, join(cacheDir, "models", model.id));
}

/**
 * Returns the path of `pinned.file` in `dir`, downloading it from `url` first when it is missing. Throws, naming the
 * file, when the download fails or the file's hash differs from the pin.
 */
export async function ensureFile(url: string, pinned: PinnedFile, dir: string): Promise<string> {
  const path = join(dir, pinned.file);
  if (!existsSync(path)) {
    await download(url, path);
  }
  const actual = await sha256Of(path);
  if (actual !== pinned.sha256) {
    // Removed so the next run downloads it again instead of failing on the same bad copy.
    rmSync(path, { force: true });
    throw new Error(`${pinned.file} hashed to ${actual}, but the pin is ${pinned.sha256}; refusing to use it`);
  }
  return path;
}

/** Writes the body of `url` to `path`, through a temporary file so an interrupted download never looks complete. */
async function download(url: string, path: string): Promise<void> {
  const partial = `${path}.partial`;
  mkdirSync(dirname(path), { recursive: true });
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error(`Could not download ${url}`, { cause: error });
  }
  if (!response.ok || response.body === null) {
    throw new Error(`Could not download ${url}: HTTP ${response.status}`);
  }
  try {
    // The same object at run time; the cast bridges the DOM lib's stream typings and Node's.
    const body = response.body as unknown as NodeReadableStream<Uint8Array>;
    await pipeline(Readable.fromWeb(body), createWriteStream(partial));
  } catch (error) {
    rmSync(partial, { force: true });
    throw new Error(`Download of ${url} failed part way`, { cause: error });
  }
  renameSync(partial, path);
}

async function sha256Of(path: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}
