// An Engine over a pinned llama-server, for the CPU real-model tier. It runs in Node only, so it lives in test/ and
// not in src/. ADR 0003 fixes how it calls the server; the comments below give the reason for each rule.
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createServer } from "node:net";
import type { Engine, EngineCapabilities, EngineEvent, EngineInput } from "../../src/engine.js";
import { BridgeError } from "../../src/errors.js";

/** The most tokens one call may generate. Short cases keep the per-pull-request job inside its time budget. */
export const MAX_NEW_TOKENS = 64;

const DEFAULT_CALL_TIMEOUT_MS = 60_000;
const CONTEXT_WINDOW = 4096;
const HEALTH_POLL_MS = 100;
const HEALTH_TIMEOUT_MS = 60_000;
// One /health request; a server that is still loading answers 503 at once, so a request this slow has hung.
const HEALTH_REQUEST_TIMEOUT_MS = 1_000;
const STOP_TIMEOUT_MS = 10_000;

export interface LlamaServerEngineOptions {
  readonly serverBin: string;
  readonly modelPath: string;
  /** The model id the engine reports. */
  readonly id: string;
  /** How long one `generate` call may take before it fails with a timeout. */
  readonly callTimeoutMs?: number;
}

/** The parts of a `/completion` response the engine reads. */
interface CompletionResponse {
  readonly content: string;
  readonly tokens_predicted: number;
  /** `"limit"` when generation stopped at `n_predict`. */
  readonly stop_type: string;
  readonly timings: { readonly prompt_n: number };
}

/**
 * Runs one GGUF model in its own llama-server process on a loopback port. It takes raw prompts only and always
 * decodes greedily, whatever temperature the input asks for, because the CPU tier asserts on what a model does at
 * temperature 0. It caps every call at {@link MAX_NEW_TOKENS} and enforces no constraints. Call `close` to stop the
 * server.
 */
export class LlamaServerEngine implements Engine {
  readonly id: string;
  readonly capabilities: EngineCapabilities = { constraints: [], rawPrompt: true, contextWindow: CONTEXT_WINDOW };
  readonly #server: ChildProcess;
  readonly #baseUrl: string;
  readonly #callTimeoutMs: number;
  readonly #stderrTail: { text: string };

  private constructor(
    id: string,
    server: ChildProcess,
    baseUrl: string,
    callTimeoutMs: number,
    stderrTail: { text: string },
  ) {
    this.id = id;
    this.#server = server;
    this.#baseUrl = baseUrl;
    this.#callTimeoutMs = callTimeoutMs;
    this.#stderrTail = stderrTail;
  }

  /** Starts a server for the model and resolves once it reports healthy. */
  static async start(options: LlamaServerEngineOptions): Promise<LlamaServerEngine> {
    const port = await freePort();
    const args = ["-m", options.modelPath, "--port", String(port), "-c", String(CONTEXT_WINDOW), "--no-webui"];
    // The macOS build offloads to Metal by default; zero GPU layers keeps the owner's Mac on the CPU, like CI.
    args.push("--n-gpu-layers", "0");
    const server = spawn(options.serverBin, args, {
      // An allowlisted environment: the server needs nothing from ours.
      env: { PATH: process.env.PATH ?? "", LANG: "C.UTF-8" },
      stdio: ["ignore", "ignore", "pipe"],
    });
    const stderrTail = { text: "" };
    server.stderr?.on("data", (chunk: Buffer) => {
      stderrTail.text = (stderrTail.text + chunk.toString()).slice(-4000);
    });
    // Without a listener, a later 'error' event, such as a failed kill, would crash the test worker.
    server.on("error", (error) => {
      stderrTail.text += `\n${error.message}`;
    });
    const baseUrl = `http://127.0.0.1:${port}`;
    try {
      // Rejects with the spawn error, such as ENOENT, when the binary cannot start.
      await once(server, "spawn");
      await waitForHealth(baseUrl, server, stderrTail);
    } catch (error) {
      // A failure to stop must not hide why the load failed, so it is only appended to the message.
      const stopFailure = await stopProcess(server).then(
        () => "",
        (stopError: unknown) => `; stopping it also failed: ${String(stopError)}`,
      );
      throw new BridgeError("model-load", `llama-server could not load ${options.modelPath}${stopFailure}`, {
        cause: error,
      });
    }
    const callTimeoutMs = options.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
    return new LlamaServerEngine(options.id, server, baseUrl, callTimeoutMs, stderrTail);
  }

  /** Stops the server: SIGTERM, then SIGKILL if it has not exited within ten seconds; throws if even that fails. */
  close(): Promise<void> {
    return stopProcess(this.#server);
  }

  async *generate(input: EngineInput, signal?: AbortSignal): AsyncGenerator<EngineEvent> {
    if (input.kind !== "prompt") {
      throw new BridgeError("engine", `LlamaServerEngine "${this.id}" takes raw prompts only`);
    }
    if (input.constraint !== undefined) {
      throw new BridgeError("grammar-init", `LlamaServerEngine "${this.id}" enforces no constraints`);
    }
    const timeout = AbortSignal.timeout(this.#callTimeoutMs);
    const callSignal = signal === undefined ? timeout : AbortSignal.any([signal, timeout]);
    try {
      // A string prompt would be tokenized with add_special on, adding a second BOS after the one the chat template
      // already wrote. Sending the ids makes the server run exactly the rendered prompt.
      const { tokens } = await this.#post<{ tokens: number[] }>(
        "/tokenize",
        { content: input.prompt, add_special: false, parse_special: true },
        callSignal,
      );
      const reply = await this.#post<CompletionResponse>(
        "/completion",
        {
          prompt: tokens,
          n_predict: Math.min(input.maxTokens ?? MAX_NEW_TOKENS, MAX_NEW_TOKENS),
          temperature: 0,
          repeat_penalty: 1,
          // A cached prefix would leave prompt_n short of the prompt's length and hide a doubled BOS.
          cache_prompt: false,
          ...(input.stop === undefined ? {} : { stop: input.stop }),
        },
        callSignal,
      );
      if (reply.timings.prompt_n !== tokens.length) {
        throw new BridgeError(
          "engine",
          `llama-server evaluated ${reply.timings.prompt_n} prompt tokens, but the rendered prompt has ${tokens.length}`,
        );
      }
      yield { type: "text", text: reply.content };
      yield {
        type: "done",
        finishReason: reply.stop_type === "limit" ? "length" : "stop",
        usage: { promptTokens: tokens.length, completionTokens: reply.tokens_predicted },
      };
    } catch (error) {
      if (signal?.aborted) {
        throw new BridgeError("aborted", "The generation was aborted", { cause: signal.reason });
      }
      if (timeout.aborted) {
        throw new BridgeError("engine", `timeout: ${this.id} took longer than ${this.#callTimeoutMs} ms`, {
          cause: error,
        });
      }
      throw error;
    }
  }

  async #post<T>(path: string, body: unknown, signal: AbortSignal): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.#baseUrl}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      // A server that died mid-run shows only as a failed fetch; its exit code and stderr say why.
      if (hasExited(this.#server)) {
        const exit = this.#server.exitCode ?? this.#server.signalCode;
        throw new BridgeError("engine", `llama-server exited (${exit}): ${this.#stderrTail.text}`, { cause: error });
      }
      throw error;
    }
    if (!response.ok) {
      throw new BridgeError("engine", `llama-server ${path} answered ${response.status}: ${await response.text()}`);
    }
    return (await response.json()) as T;
  }
}

/** Asks the OS for a loopback port that is free right now; llama-server binds it moments later. */
async function freePort(): Promise<number> {
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address() as AddressInfo;
  probe.close();
  await once(probe, "close");
  return port;
}

function hasExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

async function waitForHealth(baseUrl: string, server: ChildProcess, stderrTail: { text: string }): Promise<void> {
  const deadline = performance.now() + HEALTH_TIMEOUT_MS;
  while (performance.now() < deadline) {
    if (hasExited(server)) {
      throw new Error(`llama-server exited (${server.exitCode ?? server.signalCode}): ${stderrTail.text}`);
    }
    try {
      // Bounded, so one hung request cannot carry the wait past its deadline.
      const response = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(HEALTH_REQUEST_TIMEOUT_MS) });
      if (response.ok) {
        return;
      }
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS));
  }
  throw new Error(`llama-server did not become healthy within ${HEALTH_TIMEOUT_MS / 1000} s: ${stderrTail.text}`);
}

async function stopProcess(child: ChildProcess): Promise<void> {
  // A child that never started has no pid and nothing to stop.
  if (child.pid === undefined || hasExited(child)) {
    return;
  }
  // Listen before signalling, so an exit between the check and the kill is not missed.
  const exit = once(child, "exit");
  child.kill("SIGTERM");
  if (await exitsWithin(exit, STOP_TIMEOUT_MS)) {
    return;
  }
  child.kill("SIGKILL");
  if (!(await exitsWithin(exit, STOP_TIMEOUT_MS))) {
    throw new Error(`llama-server (pid ${child.pid}) did not exit after SIGKILL`);
  }
}

/** Whether `exit` settles within `ms`. */
async function exitsWithin(exit: Promise<unknown>, ms: number): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timedOut = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  try {
    return await Promise.race([exit.then(() => true), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}
