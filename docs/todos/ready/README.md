# Ready

The scaffold's own wishlist (not todo files; none are claimable). Wishlist items worth wiring when the first real project needs them, listed here because they are stack-specific.

| Wish | Why it is not pre-wired |
|---|---|
| Baseline ratchet for size, complexity, and duplication (per-file limits that may only go down) | Needs your linter. Pattern in [maintainability.md](../../guidelines/maintainability.md). |
| `actions.lock` + auto-merge guard + OIDC publish | Needs a deployable project. Pattern in [ci-and-release.md](../../agents/ci-and-release.md). |
| Runner selection (self-hosted with hosted fallback) | Only if you run your own runners. |
| Fact-check log validator (`scripts/fact-check-log`) | Only for research-heavy repos. Format in [research/README.md](../../research/README.md). |
| Changesets / release train | Needs a published package. |
