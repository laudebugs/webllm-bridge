# R1: Publish 0.1.0-alpha with its README, examples and results

| Field | Value |
|---|---|
| ID | `R1` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §1 |
| Depends on | B11, M3 |
| ADRs | None |
| Branch | `chore/r1-first-alpha` |
| PR title | `chore(release): publish webllm-bridge 0.1.0-alpha.0` |
| Size | S |
| PR | — |

## Goal

Publish the first alpha to npm under the `alpha` dist-tag, with a README that says exactly what works, examples for both surfaces, and the measured results table.

## Context

- Plan §1 sets the bar: Qwen3 reproduced and at least six models measured.
- The scaffold's [ci-and-release.md](../../agents/ci-and-release.md) suggests Changesets and OIDC trusted publishing with no long-lived npm token.

## Scope

**In scope:**

- README: what the bridge is, a 10-line example for `createFetch()` with the `openai` client and one for the AI SDK provider, how to pick a model, the results table link, what is unsupported, and storage persistence advice.
- `examples/openai-fetch/` and `examples/ai-sdk/`: small Vite pages.
- Changesets, a release workflow with npm trusted publishing, `actions.lock` entries.

**Out of scope** (name the todo that covers it):

- A stable 0.1.0 (after one alpha cycle of feedback).

## Target files

| File | Change |
|---|---|
| `README.md` | rewrite for users |
| `examples/**` | (new) |
| `.changeset/` | (new) |
| `.github/workflows/release.yml` | (new) |
| `docs/agents/ci-and-release.md` | fill in the release section |

## Steps

- [ ] Ask the owner to create the npm package and set up trusted publishing; record their yes.
- [ ] Write the README and examples.
- [ ] Add Changesets and the release workflow.
- [ ] Dry-run the release; then publish.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| Release workflow on a fork | does not publish |
| Example page on a browser without WebGPU | shows the `no-webgpu` message |

## Acceptance criteria

`npm view webllm-bridge@alpha` shows 0.1.0-alpha.0, and both examples run in Chrome on the owner's machine.

## Tests

The examples type-check in CI.

## Verification

```sh
make check
make test
```

## Docs to update

README, `docs/agents/ci-and-release.md`, plan status.

## Risks and open questions

Publishing is outward-facing and needs the owner's typed yes.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
