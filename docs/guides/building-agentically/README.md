# Building agentically when correctness comes first

For anyone who builds software with several AI coding agents and one person who decides, where a wrong answer costs more than a slow one. Read it before you write the first todo.

Correctness comes from three habits: code owns every guarantee, a person is asked at the moments only a person can decide, and every claim of "checked" says what was and was not run. Start with the [stop-and-ask rules](../../guidelines/stop-and-ask.md). They take minutes to write and stop the costliest mistakes.

These lessons come from one project: an assistant that reads a messy spreadsheet, maps it to a fixed import template, repairs what code can repair safely, and asks a person about the rest. A model made three bounded judgments, and code did everything else. A manager session, five builder sessions, and one owner built a first working version, covering the engine, a command line, and a server, in a few days. Most of what went wrong had little to do with the model.

## Terms used in these guides

| Term | Meaning |
|---|---|
| Owner | The human who decides what the project builds and approves what costs money or leaves the repository |
| Manager | The agent session that lands every branch and keeps the shared files consistent |
| Builder | An agent session that builds one todo in its own worktree |
| Todo | One task file in `docs/todos/`; one todo is one branch |
| Tip | The last commit of a branch, named by its commit id |
| Gate | A check that must pass before a commit or a merge |
| Port | An interface to anything with a side effect (the model, the store, the clock), so that tests can swap in a scripted double |
| Ladder | The evaluation steps from raw input to the full workflow: raw input, rules only, one model call, the whole workflow |
| Stamp | A hash that marks a reviewed set of files as unchanged |

## The guides

| Guide | Read it when you need to |
|---|---|
| [correctness-first.md](correctness-first.md) | Decide what code guarantees, what the model may do, and how to prove it |
| [human-in-the-loop.md](human-in-the-loop.md) | Decide when the product asks its user, and when your agents ask you |
| [running-several-agents.md](running-several-agents.md) | Split work among sessions and land it without drift |
| [first-week-checklist.md](first-week-checklist.md) | Set up a new project so that the first week goes right |

## Evidence and limits

- Everything here comes from one project's records and its builders' reports, as of November 2026. We did not compare any rule against a project that ignored it. Treat each "must" and "do" as a recommendation from one project.
- Names, identifiers, and evaluation figures from the project are left out on purpose. A number in a guide is what that project saw, not a target.

## Roll back

To drop a guide, delete its file and its row in this table, then remove the links to it in `AGENTS.md` and in `docs/research/scaffold-origins/README.md`.
