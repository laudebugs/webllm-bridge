// One adapter per candidate engine. Each takes the same raw prompt text and decodes greedily,
// so differences in output come from the engine, not from sampling or prompt rendering.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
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
          const sequence = context.getSequence();
          const completion = new LlamaCompletion({ contextSequence: sequence });
          let generated = 0;
          const t0 = now();
          const out = await completion.generateCompletion(model.tokenize(text, true), {
            maxTokens,
            temperature: 0,
            repeatPenalty: false,
            onToken: (tokens) => {
              generated += tokens.length;
            },
          });
          const ms = now() - t0;
          completion.dispose();
          sequence.dispose();
          return { text: out, tokens: generated, ms };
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

/** llama-server: a pinned llama.cpp binary driven over HTTP on loopback. */
export async function llamaServer(serverBin) {
  return {
    name: "llama-server",
    async load(ggufPath) {
      const port = 18000 + Math.floor(Math.random() * 1000);
      // An allowlisted environment: the server needs nothing from ours.
      const env = { PATH: process.env.PATH ?? "", HOME: mkdtempSync(join(tmpdir(), "llama-home-")), LANG: "C.UTF-8" };
      const start = now();
      const child = spawn(serverBin, ["-m", ggufPath, "--port", String(port), "-c", "4096", "--no-webui"], {
        env,
        stdio: ["ignore", "ignore", "pipe"],
      });
      let stderr = "";
      child.stderr.on("data", (d) => {
        stderr += d;
      });
      const base = `http://127.0.0.1:${port}`;
      await waitForHealth(base, child, () => stderr);
      const loadMs = now() - start;
      return {
        loadMs,
        async promptTokens(text) {
          const r = await post(`${base}/tokenize`, { content: text, add_special: false, parse_special: true });
          return r.tokens;
        },
        async generate(text, maxTokens) {
          const t0 = now();
          const r = await post(`${base}/completion`, {
            prompt: text,
            n_predict: maxTokens,
            temperature: 0,
            repeat_penalty: 1,
            cache_prompt: false,
          });
          return { text: r.content, tokens: r.tokens_predicted, ms: now() - t0 };
        },
        async close() {
          child.kill("SIGTERM");
          await once(child, "exit");
        },
      };
    },
    async close() {},
  };
}

async function waitForHealth(base, child, stderr) {
  for (let i = 0; i < 600; i++) {
    if (child.exitCode !== null) throw new Error(`llama-server exited: ${stderr().slice(-2000)}`);
    try {
      const r = await fetch(`${base}/health`);
      if (r.ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("llama-server did not become healthy within 60 s");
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

/** Transformers.js: ONNX Runtime on CPU in Node, q4 weights. */
export async function transformersJs(cacheDir) {
  const tjs = await import("@huggingface/transformers");
  tjs.env.cacheDir = cacheDir;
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
          return { text: tokenizer.decode(ids, { skip_special_tokens: true }), tokens: ids.length, ms };
        },
        async close() {
          await model.dispose();
        },
      };
    },
    async close() {},
  };
}

/** Renders each case's raw prompt from the model's own chat template, through Transformers.js. */
export async function renderPrompts(onnx, templateArgs, cases, cacheDir) {
  const tjs = await import("@huggingface/transformers");
  tjs.env.cacheDir = cacheDir;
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
