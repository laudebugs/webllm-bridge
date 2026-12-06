import { defineConfig } from "vitest/config";

// Two projects: `unit` is the offline suite `make test` runs; `real` runs real models on CPU through a pinned
// llama-server and runs only under `make test-real`, because it downloads several gigabytes of pinned files.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["test/**/*.test.ts"],
          exclude: ["test/**/*.real.test.ts"],
        },
      },
      {
        test: {
          name: "real",
          include: ["test/**/*.real.test.ts"],
          globalSetup: ["test/real/global-setup.ts"],
          // Loading a model and one capped generation each take a few seconds; the engine's own per-call timeout
          // fails a stuck call first, with a clearer message.
          testTimeout: 120_000,
          hookTimeout: 120_000,
          // One llama-server at a time, so cases do not compete for the runner's few CPUs.
          fileParallelism: false,
        },
      },
    ],
  },
});
