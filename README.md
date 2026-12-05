# scaffold

A starter for any project worked on with AI coding agents. A new repo's first session already works the way the last one ended. Use it as a **GitHub template** or clone it.

It carries the practices from three real projects (Lamina PDF, Drumrolls, Build an Agent): how work is planned, claimed, built, reviewed, and recorded. A fourth project, a spreadsheet import assistant where wrong output costs more than slow output, added the rules for asking a person and the guides in [docs/guides/building-agentically](docs/guides/building-agentically/README.md).

**Stack-agnostic.** No language, framework, or cloud is assumed. The `Makefile` has stubbed `check-code`, `test`, and `fmt` for you to fill in; the docs checks run on plain Node.

## Start a project with one command

```sh
gh repo create you/new-project --template laudebugs/scaffold --private --clone
```

Then follow [docs/guides/using-this-scaffold.md](docs/guides/using-this-scaffold.md).

## What you get

| | |
|---|---|
| `AGENTS.md` (+ `CLAUDE.md` symlink) | Short agent rules that route to detail docs |
| `docs/` | Plans, todos (ready/ongoing/done), ADRs, bugs, research, guidelines, standards, guides, each with an index and a template |
| `.agents/skills/` (+ `.claude/skills` symlink) | Skills; ships `session-name` and `write-readable-code` |
| `Makefile` | One entry point; CI runs the same targets |
| `scripts/` | Todo board and graph check, doc-index check, fact-check log check, worktree helpers, bare-clone setup |
| `.github/` | CI with one aggregate `gate`, dependabot with cooldown, PR and issue templates |
| Config | `.editorconfig`, `.gitattributes`, `.gitignore`, `.env.example`, `.jscpd.json` |

## The workflow in one paragraph

Research goes in `docs/research/`, becomes a plan in `docs/plans/`, which breaks into todos in `docs/todos/ready/`. Each todo is one branch in its own git worktree and one PR; the first commit moves it to `ongoing/` (the open PR is the lock) and the last to `done/`. Every PR is reviewed with `/code-review`, and a PR that changes code also gets the `write-readable-code` readability review. Fixes are recorded in commit messages, and squash-merge happens when CI's `gate` is green. Hard-to-reverse choices get an ADR (architecture decision record); diagnosed bugs get a folder in `docs/bugs/`.

## Where it came from

[docs/research/scaffold-origins](docs/research/scaffold-origins/README.md): what each project contributed, where they disagreed, and what was deliberately left out.

## Licence

MIT. See [LICENSE](LICENSE).
