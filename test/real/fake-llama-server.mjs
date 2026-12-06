#!/usr/bin/env node
// Stands in for llama-server in the engine's offline tests. It takes the real server's `-m <model> --port <port>`
// arguments and reads the model path as a mode:
//   ok               answers like llama-server, evaluating exactly the prompt ids it was sent
//   prompt-mismatch  reports one more evaluated prompt token than it was sent, as a doubled BOS would
//   hang             accepts /completion and never answers
// /tokenize returns one id per character, which is enough for the engine's checks.
import { createServer } from "node:http";

const args = process.argv.slice(2);
const mode = args[args.indexOf("-m") + 1];
const port = Number(args[args.indexOf("--port") + 1]);

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
  }
  return JSON.parse(body);
}

function send(response, value) {
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(value));
}

createServer(async (request, response) => {
  if (request.url === "/health") {
    send(response, { status: "ok" });
    return;
  }
  const body = await readJson(request);
  if (request.url === "/tokenize") {
    send(response, { tokens: Array.from(body.content, (character) => character.codePointAt(0)) });
    return;
  }
  if (request.url === "/completion") {
    if (mode === "hang") {
      return;
    }
    const extra = mode === "prompt-mismatch" ? 1 : 0;
    send(response, {
      content: "<tool_call>",
      tokens_predicted: 3,
      stop_type: body.n_predict === 3 ? "limit" : "eos",
      timings: { prompt_n: body.prompt.length + extra },
    });
    return;
  }
  response.statusCode = 404;
  response.end();
}).listen(port, "127.0.0.1");
