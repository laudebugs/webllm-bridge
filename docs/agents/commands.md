# Commands

`make help` is the source of truth. CI runs the same targets, so green locally means green in CI.

| Command | What it runs |
|---|---|
| `make install` | `pnpm install --frozen-lockfile`; run it first on a fresh clone (enable pnpm with `corepack enable`) |
| `make check` | `check-docs` + `check-code` |
| `make check-docs` | `scripts/check-todos.mjs` (board consistency), `scripts/check-doc-indexes.mjs` (every doc is indexed) |
| `make check-code` | `pnpm typecheck` (`src/` without Node types, then `test/` with them) and `pnpm lint` (Biome lint and format check) |
| `make test` | The scaffold's script tests, then `pnpm test` (Vitest over `test/**/*.test.ts`) |
| `make build` | `pnpm build`: `tsc -p tsconfig.build.json` writes `dist/` |
| `make fmt` | `pnpm fmt`: Biome formats the code and applies safe lint fixes such as import order |
| `make todos` | Prints the derived todo board |
| `make doctor` | Verifies required tools are installed |
| `make ci` | `check` + `test`: the whole fast lane |

## Pin tool versions in one place

Node 22 is pinned in `.nvmrc` and pnpm 10.34.9 in `packageManager` (installed through Corepack). CI reads both, and `make doctor` checks Node against `engines` (`^22.12.0 || ^24.0.0 || >=26.0.0`) and that pnpm is on the path. The stack is recorded in [ADR 0002](../decisions/0002-typescript-esm-package-on-pnpm.md).
