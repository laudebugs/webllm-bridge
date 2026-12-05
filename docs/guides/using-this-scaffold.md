# Start a new project from this scaffold

## 1. Create the repo

```sh
gh repo create you/new-project --template laudebugs/scaffold --private --clone
# or clone the bare layout:
scripts/setup-bare-clone.sh git@github.com:you/new-project.git ~/git
```

## 2. Fill in

1. `AGENTS.md`: replace each `<!-- FILL IN -->` (what it is, layout, environment quirks).
2. `README.md`: replace the scaffold description with the project's.
3. `LICENSE`: change if MIT is wrong. Add `LICENSE-DOCS` if the docs are a product.
4. `docs/agents/layout.md`: one line per top-level path.
5. `Makefile`: replace the stubbed `check-code`, `test`, `fmt` with your stack's commands.
6. `.github/workflows/ci.yml`: set the stack's setup steps; keep the `gate` job.
7. Delete what you do not need: this guide, `docs/plans/bootstrap.md`, `docs/research/scaffold-origins/` (and their index rows). Keep `docs/decisions/0001-*`.

## 3. Repo settings (GitHub)

- Branch protection on `main`: require pull requests, require the `gate` status check, linear history, no direct pushes.
- Allow squash merge only; auto-delete head branches.
- Dependabot and security updates on.

## 4. First work

1. Research in `docs/research/<topic>/` if the problem is unfamiliar.
2. Write a plan from `docs/plans/TEMPLATE.md`.
3. Break it into todos in `docs/todos/ready/`.
4. First ADR: the stack choice.
5. Work the board: `make todos`.

## Roll back

Delete the repo. Nothing outside it is touched.
