# CI and release

## Principles

- CI calls the same `make` targets developers run.
- **One aggregate gate job** (`gate`) is the only required status check in branch protection. Individual jobs can then change without editing the protection rule.
- Permissions default to `contents: read`; a job asks for more only when it needs it.
- Concurrency cancels superseded runs on a PR. Deploys are serialized and never cancelled.
- Every job has `timeout-minutes`.
- No retries in PR lanes: report flaky tests, do not hide them.
- Hangs are caught by the test runner's timeout, not by wall-clock assertions. The one exception is the `real-models` job's time budget, below, which limits the job and asserts nothing about the code.

## The `real-models` job runs real open models on every pull request

It downloads the pinned llama.cpp build and GGUF models with hash checks, then runs `make test-real`, and it is part of the `gate`. It runs on every pull request, docs-only ones included, because its first run took 16 seconds. It keeps no model cache: as of December 2026, downloading the files was faster than restoring a cache, as ADR (architecture decision record) [0003](../decisions/0003-cpu-engine-for-real-model-tests.md) records.

Its time budget is 600 seconds of job time, counted from the job's first step. When the tests run past what is left of the time budget, the job fails with a message that names the budget and the runner's CPU. A runner with a slow CPU then fails with a clear reason, not a bare timeout. `timeout-minutes: 12` is the hard stop. As of December 2026, the time budget fits at least 170 short cases on the 4-vCPU public runner, or about 100 on a 2-vCPU private one. A model that does not fit the time budget moves to the nightly WebGPU tier.

ADR 0003 lets a newer llama.cpp tag replace the pinned one only once the tag is at least a week old. Each update reruns the tier and rechecks the `/completion` route, which llama.cpp v1.0.0 labels legacy.

## Supply chain (turn these on when the project has dependencies)

- Pin actions: `gh actions-lock` records each tag's commit in `.github/workflows/actions.lock`; a CI job verifies it.
- Dependabot weekly with a cooldown, and the same minimum release age in your package manager.
- Every audit or licence ignore carries a reason and a review date.
- Workflows that handle untrusted PR code use `pull_request_target` only to read, never to run PR code; pass PR fields through `env:`, never `${{ }}` inside `run:`.
- Build with no secrets; deploy from `main` with the secrets.

## Releases

<!-- FILL IN when the project ships. Suggested: Changesets (or equivalent) with a changeset required for user-visible changes; publish via OIDC trusted publishing, not long-lived tokens; serialize releases: after a version PR merges, merge nothing else until the release run completes. -->
