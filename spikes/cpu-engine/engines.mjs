// One adapter per candidate engine. Every engine is given the same raw prompt text and decodes greedily,
// so differences in output come from the engine, not from sampling or prompt rendering.
//
// Adapter shape, shared by all three:
//   { name, info?, load(modelSource) -> Loaded, close() }
//   Loaded = { loadMs, promptTokens(text) -> ids | Promise<ids>, generate(text, maxTokens) -> Promise<Generation>, close() }
//   Generation = { text, tokens, promptEvaluated, ms }
// `modelSource` is a local GGUF path for the two llama.cpp engines and `{ repo, revision }` for Transformers.js.
// `promptEvaluated` is how many prompt tokens the engine actually ran, so a doubled BOS token shows up in the results.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";

const now = () => performance.now();

/** node-llama-cpp: llama.cpp in-process through its prebuilt Node addon, CPU only. */
export async function nodeLlamaCpp() {
  const { getLlama, LlamaCompletion } = await import("node-llama-cpp");
  // One thread per available CPU. The default ran 4 threads on the 2-vCPU runner and was 10-50x slower.
  const llama = await getLlama({ gpu: false, maxThreads: availableParallelism() });
  return {
    name: "node-llama-cpp",
    // Recorded because the hosted runner ran this engine far slower than llama-server on the same CPU.
    info: {
      buildType: llama.buildType,
      cpuMathCores: llama.cpuMathCores,
      maxThreads: llama.maxThreads,
      systemInfo: llama.systemInfo,
    },
    async load(ggufPath) {
      const start = now();
      const model = await llama.loadModel({ modelPath: ggufPath });
      const context = await model.createContext({ contextSize: 4096, threads: availableParallelism() });
      const loadMs = now() - start;
      return {
        loadMs,
        promptTokens: (text) => model.tokenize(text, true),
        async generate(text, maxTokens) {
          const tokens = model.tokenize(text, true);
          // generateCompletion always prepends BOS for models that want one, even when the prompt already starts
          // with it, so drop ours and let it add the one BOS the template wrote.
          const prependsBos = model.tokens.shouldPrependBosToken;
          const input = prependsBos && tokens[0] === model.tokens.bos ? tokens.slice(1) : tokens;
          const sequence = context.getSequence();
          const evaluatedBefore = sequence.tokenMeter.usedInputTokens;
          const completion = new LlamaCompletion({ contextSequence: sequence });
          let generated = 0;
          const t0 = now();
          const out = await completion.generateCompletion(input, {
            maxTokens,
            temperature: 0,
            repeatPenalty: false,
            onToken: (chunk) => {
              generated += chunk.length;
            },
          });
          const ms = now() - t0;
          // Measured, not computed, so a doubled BOS would show. The meter leaves out the last prompt token, which runs
          // in the first generation step: an 8-token prompt reads 7, and a prompt of 10 with a doubled BOS reads 9.
          const evaluated = sequence.tokenMeter.usedInputTokens - evaluatedBefore + 1;
          completion.dispose();
          sequence.dispose();
          return { text: out, tokens: generated, promptEvaluated: evaluated, ms };
        },
        async close() {
          await context.dispose();
          await model.dispose();
        },
      };
    },
    async close() {
      await llama.dispose();
    },
  };
}

const HEALTH_POLL_MS = 100;
const HEALTH_TIMEOUT_MS = 60_000;

/** llama-server: a pinned llama.cpp binary driven over HTTP on loopback. */
export async function llamaServer(serverBin) {
  return {
    name: "llama-server",
    async load(ggufPath) {
      const port = await freePort();
      // An allowlisted environment: the server needs nothing from ours.
      const env = { PATH: process.env.PATH ?? "", HOME: mkdtempSync(join(tmpdir(), "llama-home-")), LANG: "C.UTF-8" };
      const start = now();
      const child = spawn(serverBin, ["-m", ggufPath, "--port", String(port), "-c", "4096", "--no-webui"], {
        env,
        stdio: ["ignore", "ignore", "pipe"],
      });
      // A missing or unrunnable binary is reported as an 'error' event, not an exit; without a listener it would crash
      // the whole comparison.
      const failure = { error: null };
      child.on("error", (error) => {
        failure.error = error;
      });
      const stderr = { tail: "" };
      child.stderr.on("data", (d) => {
        stderr.tail = (stderr.tail + d).slice(-4000);
      });
      const base = `http://127.0.0.1:${port}`;
      try {
        // Rejects with the spawn error (such as ENOENT) when the binary cannot start.
        await once(child, "spawn");
        await waitForHealth(base, child, stderr, failure);
      } catch (error) {
        await stop(child);
        throw error;
      }
      const loadMs = now() - start;
      const tokenize = async (text) =>
        (await post(`${base}/tokenize`, { content: text, add_special: false, parse_special: true })).tokens;
      return {
        loadMs,
        promptTokens: tokenize,
        async generate(text, maxTokens) {
          // /completion tokenizes a string prompt with add_special on, which adds a second BOS after the one the
          // template wrote. Sending the ids from /tokenize makes the server run exactly the rendered prompt.
          const ids = await tokenize(text);
          const t0 = now();
          const r = await post(`${base}/completion`, {
            prompt: ids,
            n_predict: maxTokens,
            temperature: 0,
            repeat_penalty: 1,
            cache_prompt: false,
          });
          return { text: r.content, tokens: r.tokens_predicted, promptEvaluated: r.timings?.prompt_n, ms: now() - t0 };
        },
        close: () => stop(child),
      };
    },
    // Each loaded model owns its own server process, so the engine holds nothing to release.
    async close() {},
  };
}

/** Asks the OS for an unused loopback port, so two servers never share one. */
async function freePort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  server.close();
  await once(server, "close");
  return port;
}

const STOP_TIMEOUT_MS = 10_000;

// A child that never started (spawn error) has no pid and nothing to stop.
const exited = (child) => child.pid === undefined || child.exitCode !== null || child.signalCode !== null;

/** Stops the server with SIGTERM, then SIGKILL if it has not exited within STOP_TIMEOUT_MS. */
async function stop(child) {
  if (exited(child)) return;
  // Listen before signalling, so an exit between the check and the kill is not missed.
  const exit = once(child, "exit");
  child.kill("SIGTERM");
  const timer = setTimeout(() => child.kill("SIGKILL"), STOP_TIMEOUT_MS);
  await exit;
  clearTimeout(timer);
}

async function waitForHealth(base, child, stderr, failure) {
  const deadline = now() + HEALTH_TIMEOUT_MS;
  while (now() < deadline) {
    if (failure.error) throw new Error(`llama-server did not start: ${failure.error.message}`);
    if (exited(child)) {
      throw new Error(`llama-server exited (${child.exitCode ?? child.signalCode}): ${stderr.tail}`);
    }
    try {
      const r = await fetch(`${base}/health`);
      if (r.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_MS));
  }
  throw new Error(`llama-server did not become healthy within ${HEALTH_TIMEOUT_MS / 1000} s: ${stderr.tail}`);
}

async function post(url, body) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${url}: ${r.status} ${await r.text()}`);
  return r.json();
}

/** Loads Transformers.js with its download cache in `cacheDir`; the cache setting is global to the module. */
async function loadTransformers(cacheDir) {
  const tjs = await import("@huggingface/transformers");
  tjs.env.cacheDir = cacheDir;
  return tjs;
}

/** Transformers.js: ONNX Runtime on CPU in Node, q4 weights. */
export async function transformersJs(cacheDir) {
  const tjs = await loadTransformers(cacheDir);
  return {
    name: "transformers.js",
    async load(onnx) {
      const start = now();
      const opts = { revision: onnx.revision };
      const tokenizer = await tjs.AutoTokenizer.from_pretrained(onnx.repo, opts);
      const model = await tjs.AutoModelForCausalLM.from_pretrained(onnx.repo, { ...opts, dtype: "q4", device: "cpu" });
      const loadMs = now() - start;
      return {
        loadMs,
        promptTokens: (text) => Array.from(tokenizer(text, { add_special_tokens: false }).input_ids.data, Number),
        async generate(text, maxTokens) {
          const inputs = tokenizer(text, { add_special_tokens: false });
          const t0 = now();
          const out = await model.generate({ ...inputs, max_new_tokens: maxTokens, do_sample: false });
          const ms = now() - t0;
          const promptLength = inputs.input_ids.dims[1];
          const ids = Array.from(out.data, Number).slice(promptLength);
          return {
            text: tokenizer.decode(ids, { skip_special_tokens: true }),
            tokens: ids.length,
            promptEvaluated: promptLength,
            ms,
          };
        },
        async close() {
          await model.dispose();
        },
      };
    },
    // The ONNX sessions belong to each loaded model, so the engine holds nothing to release.
    async close() {},
  };
}

/** Renders each case's raw prompt from the model's own chat template, through Transformers.js. */
export async function renderPrompts(onnx, templateArgs, cases, cacheDir) {
  const tjs = await loadTransformers(cacheDir);
  const tokenizer = await tjs.AutoTokenizer.from_pretrained(onnx.repo, { revision: onnx.revision });
  return cases.map((c) => ({
    id: c.id,
    text: tokenizer.apply_chat_template(c.messages, {
      tools: c.tools,
      add_generation_prompt: true,
      tokenize: false,
      ...templateArgs,
    }),
  }));
}
