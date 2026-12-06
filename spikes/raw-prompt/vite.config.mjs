// Serves the spike page and saves each run's results: the page POSTs its JSON to /save, which writes
// results/<timestamp>.json, so a run leaves a file to commit instead of text to copy out of the browser.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";

const RESULTS_DIR = join(import.meta.dirname, "results");

function saveResults() {
  return {
    name: "save-results",
    configureServer(server) {
      server.middlewares.use("/save", (request, response) => {
        let body = "";
        request.on("data", (chunk) => {
          body += chunk;
        });
        request.on("end", () => {
          let results;
          try {
            results = JSON.parse(body);
          } catch (error) {
            response.statusCode = 400;
            response.end(`not JSON: ${error.message}`);
            return;
          }
          mkdirSync(RESULTS_DIR, { recursive: true });
          const path = join(RESULTS_DIR, `${results.startedAt.replaceAll(":", "-")}.json`);
          writeFileSync(path, `${JSON.stringify(results, null, 2)}\n`);
          response.end(path);
        });
      });
    },
  };
}

export default defineConfig({ plugins: [saveResults()], server: { port: 5199, strictPort: true } });
