# Commands

`make help` is the source of truth. CI runs the same targets, so green locally means green in CI.

| Command | What it runs |
|---|---|
| `make install` | `pnpm install --frozen-lockfile`; run it first on a fresh clone (enable pnpm with `corepack enable`) |
| `make check` | `check-docs` + `check-code` |
| `make check-docs` | `scripts/check-todos.mjs` (board consistency), `scripts/check-doc-indexes.mjs` (every doc is indexed) |
| `make check-code` | `pnpm typecheck` (`src/` without Node types, then `test/` with them) and `pnpm lint` (Biome lint and format check) |
| `make test` | The scaffold's script tests, then `pnpm test` (the Vitest project `unit`: `test/**/*.test.ts` except `*.real.test.ts`) |
| `make test-real` | `pnpm test:real` (the Vitest project `real`: `test/**/*.real.test.ts`), real models on CPU through a pinned llama-server; see below |
| `make build` | `pnpm build`: `tsc -p tsconfig.build.json` writes `dist/` |
| `make fmt` | `pnpm fmt`: Biome formats the code and applies safe lint fixes such as import order |
| `make todos` | Prints the derived todo board |
| `make doctor` | Verifies required tools are installed |
| `make ci` | `check` + `test`: the whole fast lane |

## Pin tool versions in one place

Node 22 is pinned in `.nvmrc` and pnpm 10.34.9 in `packageManager` (installed through Corepack). CI reads both, and `make doctor` checks Node against `engines` (`^22.12.0 || ^24.0.0 || >=26.0.0`) and that pnpm is on the path. The stack is recorded in [ADR 0002](../decisions/0002-typescript-esm-package-on-pnpm.md).

## `make test-real` runs real models on CPU

The real-model tier ([ADR 0003](../decisions/0003-cpu-engine-for-real-model-tests.md)) first downloads the llama.cpp build and the GGUF models that `test/real/models.json` pins, and checks each file's SHA-256. A file whose hash differs fails the run before any model loads. The files stay in `.cache/real-models/` (ignored by git) between local runs, and each run hashes them again; set `REAL_MODELS_CACHE` to keep them elsewhere. The first run downloads about 2 GB.

`models.json` pins a build for `linux-x64` (CI) and `darwin-arm64` (an Apple-silicon Mac). On a Mac the engine sets zero GPU layers, so it runs on the CPU as CI does.

Record mode writes each real output as a fixture under `test/fixtures/outputs/<family>/<model>/<case>.json`, with what produced it (see the [fixtures README](../../test/fixtures/README.md)):

```
make test-real RECORD=1      # write fixtures that do not exist yet
make test-real RECORD=force  # overwrite existing fixtures too
```

Assert on parsed structure, such as the tool name and arguments, and never on exact text: the same build writes different text on different CPUs.
