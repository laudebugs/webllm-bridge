// For each model: does WebLLM's raw-prompt path tokenize the official template's special tokens as single tokens,
// does it add a BOS, and do stop strings and stop tokens end generation where the chat path ends it? The reference
// prompts and ids come from render.mjs (prompts.json); this page only runs WebLLM.
import { CreateMLCEngine, prebuiltAppConfig } from "@mlc-ai/web-llm";
import { CONVERSATIONS } from "../cases.mjs";
import prompts from "../prompts.json";

// Must match the @mlc-ai/web-llm version in package.json; it is recorded with the results.
const WEBLLM_VERSION = "0.2.89";
const MAX_TOKENS = 64;
const RECORDED_OUTPUT_IDS = 20;

const statusLine = document.getElementById("status");
const logBox = document.getElementById("log");
const log = (text) => {
  logBox.textContent += `${text}\n`;
};

/** The prebuilt app config with each model's weights pinned to the MLC revision the reference was checked against. */
function pinnedAppConfig() {
  const records = prompts.map((model) => {
    const record = prebuiltAppConfig.model_list.find((r) => r.model_id === model.webllmId);
    if (record === undefined) throw new Error(`WebLLM ${WEBLLM_VERSION} has no prebuilt ${model.webllmId}`);
    return { ...record, model: `https://huggingface.co/mlc-ai/${model.webllmId}/resolve/${model.mlcRevision}/` };
  });
  return { ...prebuiltAppConfig, model_list: records };
}

// How many ids to show from each side where two id lists first differ.
const CONTEXT_IDS = 5;

function firstDifference(webllmIds, referenceIds) {
  const length = Math.max(webllmIds.length, referenceIds.length);
  for (let i = 0; i < length; i += 1) {
    if (webllmIds[i] !== referenceIds[i]) {
      return {
        index: i,
        webllm: webllmIds.slice(i, i + CONTEXT_IDS),
        reference: referenceIds.slice(i, i + CONTEXT_IDS),
      };
    }
  }
  return null;
}

async function compareTokens(engine, text, referenceIds) {
  const ids = Array.from(await engine.tokenize(text));
  const difference = firstDifference(ids, referenceIds);
  return { webllmLength: ids.length, referenceLength: referenceIds.length, identical: difference === null, difference };
}

/** One non-streaming generation, summarised. `firstIds` re-tokenizes the output text, not the sampled ids. */
async function summarise(engine, reply, text) {
  const choice = reply.choices[0];
  return {
    text,
    finishReason: choice.finish_reason,
    usage: reply.usage,
    firstIds: Array.from(await engine.tokenize(text)).slice(0, RECORDED_OUTPUT_IDS),
  };
}

async function rawGeneration(engine, prompt, extra = {}) {
  const reply = await engine.completions.create({ prompt, max_tokens: MAX_TOKENS, temperature: 0, ...extra });
  return summarise(engine, reply, reply.choices[0].text);
}

async function chatGeneration(engine, model) {
  const reply = await engine.chat.completions.create({
    messages: CONVERSATIONS.plain.messages,
    max_tokens: MAX_TOKENS,
    temperature: 0,
    ...(model.thinkingBlock ? { extra_body: { enable_thinking: false } } : {}),
  });
  return summarise(engine, reply, reply.choices[0].message.content ?? "");
}

/** Streams a raw prompt with usage on, and reports whether the final chunk carried usage. */
async function rawStreaming(engine, prompt) {
  const stream = await engine.completions.create({
    prompt,
    max_tokens: MAX_TOKENS,
    temperature: 0,
    stream: true,
    stream_options: { include_usage: true },
  });
  let chunks = 0;
  let text = "";
  let usage = null;
  let finishReason = null;
  for await (const chunk of stream) {
    chunks += 1;
    text += chunk.choices[0]?.text ?? "";
    finishReason = chunk.choices[0]?.finish_reason ?? finishReason;
    if (chunk.usage) usage = chunk.usage;
  }
  return { chunks, text, finishReason, usage };
}

/** Calls interruptGenerate after two chunks and records how the stream ends, then whether the engine still works. */
async function interruptAfterTwoChunks(engine, prompt) {
  const stream = await engine.completions.create({ prompt, max_tokens: MAX_TOKENS, temperature: 0, stream: true });
  let chunks = 0;
  let chunksAfterInterrupt = 0;
  let finishReason = null;
  let error = null;
  try {
    for await (const chunk of stream) {
      chunks += 1;
      if (chunks > 2) chunksAfterInterrupt += 1;
      finishReason = chunk.choices[0]?.finish_reason ?? finishReason;
      if (chunks === 2) engine.interruptGenerate();
    }
  } catch (caught) {
    error = String(caught);
  }
  // `next` is the key the committed results use for the follow-up call.
  return { chunks, chunksAfterInterrupt, finishReason, error, next: await tryNextCall(engine, prompt) };
}

/** Leaves the stream with `break` (its return()) after two chunks, then checks whether the engine still works. */
async function returnAfterTwoChunks(engine, prompt) {
  const stream = await engine.completions.create({ prompt, max_tokens: MAX_TOKENS, temperature: 0, stream: true });
  let chunks = 0;
  for await (const _chunk of stream) {
    chunks += 1;
    if (chunks === 2) break;
  }
  return { chunks, next: await tryNextCall(engine, prompt) };
}

/** Makes one short raw call and reports whether it worked, to show the engine is usable after a stream ends early. */
async function tryNextCall(engine, prompt) {
  try {
    const reply = await engine.completions.create({ prompt, max_tokens: 4, temperature: 0 });
    return { ok: true, promptTokens: reply.usage?.prompt_tokens, text: reply.choices[0].text };
  } catch (caught) {
    return { ok: false, error: String(caught) };
  }
}

/** Runs one step and records its result or its error, so one failure does not hide the other measurements. */
async function step(name, run) {
  statusLine.textContent = name;
  try {
    const result = await run();
    log(`${name}: ok`);
    return result;
  } catch (caught) {
    log(`${name}: ERROR ${caught}`);
    return { error: String(caught) };
  }
}

async function measure(model, appConfig) {
  const result = { webllmId: model.webllmId, mlcRevision: model.mlcRevision, upstream: model.upstream };
  const started = performance.now();
  const engine = await CreateMLCEngine(model.webllmId, {
    appConfig,
    initProgressCallback: (report) => {
      statusLine.textContent = `${model.webllmId}: ${report.text}`;
    },
  });
  result.loadSeconds = (performance.now() - started) / 1000;
  log(`${model.webllmId}: loaded in ${result.loadSeconds.toFixed(1)} s`);
  try {
    const { tools: toolsPrompt, plain: plainPrompt } = model.prompts;
    result.tokenize = await step(`${model.webllmId} tokenize`, async () => ({
      tools: await compareTokens(engine, toolsPrompt.text, toolsPrompt.ids),
      plain: await compareTokens(engine, plainPrompt.text, plainPrompt.ids),
      specials: Object.fromEntries(
        await Promise.all(
          Object.entries(model.specials).map(async ([text, ids]) => [
            text,
            { webllm: Array.from(await engine.tokenize(text)), reference: ids },
          ]),
        ),
      ),
    }));
    result.raw = await step(`${model.webllmId} raw generations`, async () => ({
      toolsNatural: await rawGeneration(engine, toolsPrompt.text),
      toolsStopAtCloseTag: await rawGeneration(engine, toolsPrompt.text, { stop: ["</tool_call>"] }),
      plain: await rawGeneration(engine, plainPrompt.text),
    }));
    result.chat = await step(`${model.webllmId} chat generation`, async () => ({
      plain: await chatGeneration(engine, model),
    }));
    result.streaming = await step(`${model.webllmId} raw streaming`, () => rawStreaming(engine, toolsPrompt.text));
    result.interrupt = await step(`${model.webllmId} interrupt`, () =>
      interruptAfterTwoChunks(engine, toolsPrompt.text),
    );
    result.earlyReturn = await step(`${model.webllmId} early return`, () =>
      returnAfterTwoChunks(engine, toolsPrompt.text),
    );
  } finally {
    await engine.unload();
  }
  return result;
}

async function environment() {
  const adapter = await navigator.gpu?.requestAdapter();
  const info = adapter?.info ?? {};
  return {
    userAgent: navigator.userAgent,
    gpu: { vendor: info.vendor, architecture: info.architecture, device: info.device, description: info.description },
    webllm: WEBLLM_VERSION,
  };
}

async function main() {
  const wanted = new URLSearchParams(location.search).get("models")?.split(",");
  const models = wanted ? prompts.filter((model) => wanted.includes(model.webllmId)) : prompts;
  const run = { startedAt: new Date().toISOString(), environment: await environment(), models: [] };
  const appConfig = pinnedAppConfig();
  for (const model of models) {
    try {
      run.models.push(await measure(model, appConfig));
    } catch (caught) {
      log(`${model.webllmId}: ERROR ${caught}`);
      run.models.push({ webllmId: model.webllmId, error: String(caught) });
    }
  }
  run.finishedAt = new Date().toISOString();
  // A failed save would lose a run that took gigabytes of downloads, so the results also go to the page and console.
  const json = JSON.stringify(run);
  console.log(json);
  const response = await fetch("/save", { method: "POST", body: json }).catch((caught) => ({
    ok: false,
    statusText: String(caught),
  }));
  if (!response.ok) {
    logBox.textContent += `\nSave failed (${response.statusText}); the results are below and in the console.\n${json}\n`;
    statusLine.textContent = "Done, but the save failed";
    document.title = "Raw-prompt spike save failed";
    return;
  }
  statusLine.textContent = `Done. Saved ${await response.text()}`;
  document.title = "Raw-prompt spike done";
}

main().catch((caught) => {
  statusLine.textContent = `Failed: ${caught}`;
  document.title = "Raw-prompt spike failed";
});
