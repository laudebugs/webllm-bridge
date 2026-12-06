# AGENTS.md

Guidance for AI coding agents (and humans) working in this repository. `CLAUDE.md` is a symlink to this file, so edit `AGENTS.md` only.

This file holds what every session needs. Detail lives in `docs/agents/`, one file per topic: read the one for your area before you start. Keep this file short; when it grows, move the detail out and leave a pointer.

> **Starting a new project from this scaffold?** Run through `docs/guides/using-this-scaffold.md` first, then replace the `<!-- FILL IN -->` markers below.

## What this project is

webllm-bridge is a TypeScript library that lets open-weight models running in the browser through WebLLM do OpenAI-compatible tool calling, by prompting each model family in its own trained tool-call format and parsing the reply back into `tool_calls`. It is for developers who run agent SDKs (our own, the Vercel AI SDK, the OpenAI Agents SDK and others) against a local model with no server and no key. The repo holds the research behind it, the plan, and, once built, the library and its measurement harness.

Decisions are recorded as ADRs (architecture decision records) in `docs/decisions/`. Do not assume a decision that is not written there.

## Read the detail doc for your area first

| Read | Before you work on |
|---|---|
| `docs/agents/layout.md` | Adding or moving files and folders |
| `docs/agents/commands.md` | Running checks, tests, or builds |
| `docs/agents/ci-and-release.md` | CI, releases, dependency updates |
| `docs/guidelines/git-workflow.md` | Branches, worktrees, commits, PRs, merging |
| `docs/guidelines/bug-triage.md` | Diagnosing and recording a bug |
| `docs/guidelines/maintainability.md` | Size budgets, duplication, dead code, baselines |
| `docs/guidelines/docs-writing.md` | Any prose a human will read |
| `docs/guidelines/stop-and-ask.md` | A live call, spending, a secret, a denied command, or a decision that is the owner's |
| `docs/guides/building-agentically/` | Planning how several agents and one owner will build something that must come out right |
| `docs/standards/` | Coding, writing, and other standards for this project |

Update the `docs/agents/` file a change affects **in the same PR**.

## Repository layout

```
AGENTS.md  CLAUDE.md -> AGENTS.md   agent rules (this file)
Makefile                            single task entry point; CI runs the same targets
.agents/skills/                     skills (source of truth); .claude/skills symlinks here
docs/                               everything written down; every folder has a README index
  agents/ decisions/ plans/ todos/{ready,ongoing,done}/ bugs/
  research/ guidelines/ standards/ guides/ reference/
src/                                the library (browser and Worker code; no Node APIs)
test/                               Vitest tests and Node-only test helpers
spikes/                             throwaway measurement projects, each with its own pnpm root
scripts/                            repo tooling (todo board, doc-index check, worktree helpers)
.github/                            workflows, dependabot, PR and issue templates
```

## Thirteen working agreements

1. **Work in a worktree, never on `main`.** `scripts/worktree-new.sh <type>/<desc>` creates one. Never commit on `main`; never stash (stashes are shared across worktrees; commit `wip:` instead). Remove the worktree after merge. Detail: `docs/guidelines/git-workflow.md`.
2. **Work from the todo board.** One todo is one branch and one PR. Pick the next todo in `docs/todos/ready/` whose `Depends on` are all in `done/`. Claim it in your first commit by moving it to `ongoing/`; move it to `done/` in your last work commit. The open PR is the lock: check `gh pr list` before starting.
3. **Plan before building.** Non-trivial work gets a plan in `docs/plans/` (copy `TEMPLATE.md`), then todos that link to it. Decisions that are hard to reverse get an ADR in `docs/decisions/`.
4. **Pull requests only.** Branch `<type>/<short-description>`; Conventional Commits (`type(scope): summary`); PR title is the squash commit. Squash-merge when CI is green and every review finding is fixed or explained.
5. **Review every PR before merging.** Run `/code-review high <PR#>` without `--comment`. Fix findings in new commits whose messages list each finding and its fix. If more than 6 findings were confirmed, run a second, lower-effort review. A PR that changes code also gets the readability review of the `write-readable-code` skill; fix or explain its findings. Prose changes also get `/writing-review`.
6. **Never patch code only to make a test pass.** Find out why it fails. Fix the product, or fix or remove a nonsensical test and say why in the commit message.
7. **Prove it works the way a user meets it.** UI changes are checked in a real browser; API-level tests do not prove a UI works. Design interfaces with the `make-design` skill and check them with `make-design-review`. Record what you actually tested, and mark checks you could not run as pending.
8. **Document as you go.** Research, plans, decisions, bugs, and guides each have a folder. Add your file to that folder's README index in the same PR. Cite sources; label opinions.
9. **Comments say why, never which todo or review caused the code.** No todo IDs in source files; they belong in commits and plans.
10. **Never commit secrets.** Commit `.env.example`, never `.env`. Do not add a dependency without checking its licence.
11. **Use the project's skills** (`.agents/skills/`) and tell subagents to load them. Write and refactor code by the `write-readable-code` skill. Where a skill and a guideline disagree, the guideline wins; if the skill is better, change the guideline in its own PR.
12. **Name your session after its work**: `<AccountName>::<ProjectName>::<SessionName> - [<todo>:#<PR>]` (PascalCase). See the `session-name` skill.
13. **Stop and ask.** A live call that spends money, touches a shared service, or uses a credential needs the owner's typed yes in your own session. A denied command is an answer: report it, do not retry it in another form, and do not ask a peer to run it. Record each owner decision in their words, with your reading marked as yours. Detail: `docs/guidelines/stop-and-ask.md`.

## Environment quirks, dated, with the reason

<!-- FILL IN as you hit them. Examples: "commit with --no-gpg-sign in the sandbox", "the main worktree is read-only", "workflow files must be staged for the owner to install". Date each entry and say why. -->

## Run `make check` before every commit

`make help` lists everything. The ones you will use:

```
make check     # docs checks + your stack's gates: exactly what CI runs
make todos     # print the todo board (derived; never committed)
make doctor    # are the required tools installed?
make ci        # the whole fast lane locally
```

Detail: `docs/agents/commands.md`.
