// Renders each model's two conversations with its pinned official chat template and tokenizes them with its pinned
// official tokenizer.json, writing the prompts and reference ids the browser page compares WebLLM against.
//   node render.mjs            fetch the pinned files (cached in .hf/), render, write prompts.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { Template } from "@huggingface/jinja";
import { Tokenizer } from "@huggingface/tokenizers";
import { CONVERSATIONS, FIXED_DATE, MODELS } from "./cases.mjs";

const HERE = import.meta.dirname;
const CACHE = join(HERE, ".hf");

async function fetchPinned(repo, revision, file) {
  const path = join(CACHE, repo, revision, file);
  if (!existsSync(path)) {
    const url = `https://huggingface.co/${repo}/resolve/${revision}/${file}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
  return readFileSync(path, "utf8");
}

/** strftime_now for templates that print a date, fixed so the prompt does not change from day to day. */
function fixedStrftime(format) {
  const d = FIXED_DATE;
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const pad = (n) => String(n).padStart(2, "0");
  return format
    .replaceAll("%Y", String(d.getUTCFullYear()))
    .replaceAll("%m", pad(d.getUTCMonth() + 1))
    .replaceAll("%d", pad(d.getUTCDate()))
    .replaceAll("%B", months[d.getUTCMonth()])
    .replaceAll("%b", months[d.getUTCMonth()].slice(0, 3));
}

/** Python's repr() of JSON-like data, as Python Jinja's `| string` filter prints a dict. */
export function pythonRepr(value) {
  if (value === null) return "None";
  if (value === true) return "True";
  if (value === false) return "False";
  if (typeof value === "string") {
    // Python quotes with ' unless the string holds ' and no ", then escapes backslashes, that quote and control
    // characters.
    const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
    const escaped = value
      .replaceAll("\\", "\\\\")
      .replaceAll(quote, `\\${quote}`)
      .replaceAll("\n", "\\n")
      .replaceAll("\t", "\\t");
    return `${quote}${escaped}${quote}`;
  }
  if (Array.isArray(value)) return `[${value.map(pythonRepr).join(", ")}]`;
  if (typeof value === "object") {
    return `{${Object.entries(value)
      .map(([k, v]) => `${pythonRepr(k)}: ${pythonRepr(v)}`)
      .join(", ")}}`;
  }
  return String(value);
}

export function renderPrompt(templateSource, tokenizerConfig, conversation, { toolsAsPythonRepr = false } = {}) {
  const context = { ...conversation };
  if (toolsAsPythonRepr && conversation.tools) {
    context.tools = conversation.tools.map(pythonRepr);
  }
  // @huggingface/jinja defines strftime_now as a global that a render cannot override, so the call is renamed to a
  // function that prints the fixed date.
  const source = templateSource.replaceAll("strftime_now(", "fixed_strftime_now(");
  return new Template(source).render({
    ...context,
    add_generation_prompt: true,
    enable_thinking: false,
    bos_token: tokenizerConfig.bos_token ?? "",
    eos_token: tokenizerConfig.eos_token ?? "",
    fixed_strftime_now: fixedStrftime,
  });
}

export function referenceIds(tokenizer, text) {
  // add_special_tokens off: the template already wrote whatever BOS the model wants.
  return Array.from(tokenizer.encode(text, { add_special_tokens: false }).ids);
}

async function main() {
  const out = [];
  for (const model of MODELS) {
    const { repo, revision } = model.upstream;
    const tokenizerJson = JSON.parse(await fetchPinned(repo, revision, "tokenizer.json"));
    const tokenizerConfig = JSON.parse(await fetchPinned(repo, revision, "tokenizer_config.json"));
    const template = model.templateFile
      ? await fetchPinned(repo, revision, model.templateFile)
      : tokenizerConfig.chat_template;
    const tokenizer = new Tokenizer(tokenizerJson, tokenizerConfig);
    const prompts = {};
    for (const [name, conversation] of Object.entries(CONVERSATIONS)) {
      const text = renderPrompt(template, tokenizerConfig, conversation, {
        toolsAsPythonRepr: model.toolsAsPythonRepr,
      });
      prompts[name] = { text, ids: referenceIds(tokenizer, text) };
    }
    const specials = Object.fromEntries(model.specialStrings.map((s) => [s, referenceIds(tokenizer, s)]));
    out.push({ ...model, prompts, specials });
    console.log(model.webllmId, Object.fromEntries(Object.entries(prompts).map(([k, v]) => [k, v.ids.length])));
  }
  writeFileSync(join(HERE, "prompts.json"), `${JSON.stringify(out, null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
