# C2: Run WebLLM against real models on a self-hosted GPU runner

| Field | Value |
|---|---|
| ID | `C2` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D14 |
| Depends on | B9, B10a |
| ADRs | None |
| Branch | `ci/c2-gpu-runner` |
| PR title | `ci(test): add WebLLM real-model tests on a self-hosted runner` |
| Size | M |
| PR | — |

## Goal

Add the WebGPU test tier: a self-hosted runner on the owner's Mac runs WebLLM in real Chrome through `createFetch()`, nightly, before every release, and on a pull request when the owner adds the `gpu-test` label. It tests what the CPU tier cannot: WebLLM's prompt path, `structural_tag` constraints, streaming, abort and the q4f16 builds.

## Context

- Plan D14; the owner chose a self-hosted runner on their Mac (2026-12-06).
- GitHub's guidance is that self-hosted runners should not run untrusted code from public forks; this repo is private, and the job also refuses fork PRs.

## Scope

**In scope:**

- `docs/guides/gpu-runner.md`: how the owner installs and runs the runner (a dedicated macOS user, no credentials in its environment, labels `self-hosted, macOS, webgpu`), and how to stop it.
- `.github/workflows/webllm.yml`: on `schedule` (nightly), `workflow_dispatch`, a release tag, and `pull_request` with the `gpu-test` label from a branch of this repository; never `pull_request_target`; permissions read-only; no secrets.
- `test/webgpu/`: a Playwright suite that loads each model in `test/webgpu/models.json` (WebLLM prebuilt ids) and runs each handler's real cases through `createFetch()`, plus abort and streaming checks; record mode writes fixtures as C1's does, marked `engine: webllm`.
- Results summary posted as the job summary.

**Out of scope** (name the todo that covers it):

- Full measurements (M2, M3); they may use this runner by hand.

## Target files

| File | Change |
|---|---|
| `docs/guides/gpu-runner.md` | (new) |
| `.github/workflows/webllm.yml` | (new) |
| `test/webgpu/**` | (new) |
| `Makefile` | add `test-webgpu` |
| `docs/agents/ci-and-release.md` | document the tier |

## Steps

- [ ] Write the runner guide; ask the owner to install it and confirm it is online.
- [ ] Write the workflow with the fork and label guards.
- [ ] Write the Playwright suite with Qwen3 1.7B and one model per 0.1 handler.
- [ ] Run it by `workflow_dispatch` and record the result in the PR.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| PR from a fork with the label | job does not run |
| Runner offline | nightly job queues; the PR gate does not depend on it |
| Model load fails on the runner | case fails with `model-load`; other models still run |
| Device lost mid-generation | case fails with `engine-error`; the browser restarts for the next case |

## Acceptance criteria

One dispatched run passes on the owner's Mac, and the nightly schedule is enabled.

## Tests

The Playwright suite itself.

## Verification

```sh
make test-webgpu   # on the runner
make check
make test
```

## Docs to update

`docs/guides/README.md`, `docs/agents/ci-and-release.md`.

## Risks and open questions

The runner depends on the owner's machine being on; nightly results may be missing on some days, and R1 waits for a green run.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
