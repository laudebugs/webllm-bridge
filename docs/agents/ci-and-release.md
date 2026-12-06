# CI and release

## Principles

- CI calls the same `make` targets developers run.
- **One aggregate gate job** (`gate`) is the only required status check in branch protection. Individual jobs can then change without editing the protection rule.
- Permissions default to `contents: read`; a job asks for more only when it needs it.
- Concurrency cancels superseded runs on a PR. Deploys are serialized and never cancelled.
- Every job has `timeout-minutes`.
- No retries in PR lanes: report flaky tests, do not hide them.
- Hangs are caught by the test runner's timeout, not by wall-clock assertions. The one exception is the `real-models` job's time cap, below, which is a budget and not a test.

## The `real-models` job runs real open models on every pull request

It downloads the pinned llama-server build and GGUF models with hash checks, then runs `make test-real`, and it is part of the `gate`. It runs on every pull request, docs-only ones included, because it takes seconds. It keeps no model cache: as of December 2026, downloading the files was faster than restoring a cache ([ADR 0003](../decisions/0003-cpu-engine-for-real-model-tests.md)).

Its budget is 600 seconds of job time, counted from the job's first step. When the tests run past what is left of it, the job fails with a message that names the cap and the runner's CPU, so a slow CPU draw does not end in an unexplained timeout. `timeout-minutes: 12` is the hard stop. As of December 2026, the budget fits at least 170 short cases on the 4-vCPU public runner, or about 100 on a 2-vCPU private one. Slower models move to the nightly WebGPU tier.

A newer llama.cpp tag replaces the pinned one only once it is at least a week old. Each update reruns the tier and rechecks the `/completion` route, which llama.cpp v1.0.0 labels legacy.

## Supply chain (turn these on when the project has dependencies)

- Pin actions: `gh actions-lock` records each tag's commit in `.github/workflows/actions.lock`; a CI job verifies it.
- Dependabot weekly with a cooldown, and the same minimum release age in your package manager.
- Every audit or licence ignore carries a reason and a review date.
- Workflows that handle untrusted PR code use `pull_request_target` only to read, never to run PR code; pass PR fields through `env:`, never `${{ }}` inside `run:`.
- Build with no secrets; deploy from `main` with the secrets.

## Releases

<!-- FILL IN when the project ships. Suggested: Changesets (or equivalent) with a changeset required for user-visible changes; publish via OIDC trusted publishing, not long-lived tokens; serialize releases: after a version PR merges, merge nothing else until the release run completes. -->
