---
name: write-readable-code
description: Write and review code so a new reader understands it on one read, with research-rated practices for names, expressions, control flow, functions, comments, types, errors and tests. Use whenever writing or refactoring non-trivial code, when the user asks for readable or cleaner code or a readability review, or when a pull request that changes code is going through review, alongside /code-review. Not for finding bugs (use /code-review) or for documentation prose (use /writing).
---

# Write readable code

Ask one question of every line: what would a new reader get wrong here? Names that mislead, side effects packed into expressions and layout that hides block structure all invite a confident wrong answer. A longer name, a helper, a comment or a type annotation helps only when it carries information the reader lacks. Otherwise it adds text or a jump.

Writing or refactoring code? Follow "Write it". Reviewing a change? Follow "Review it" and use the same practices as the yardstick. A repository's documented standards and local habits beat anything here.

Each practice carries a weight:

- **Require**: breaking it misleads readers or hides a hazard. Fix it.
- **Prefer**: usually clearer. Follow it unless this case reads better otherwise.
- **Convention**: sensible and common, with no direct study behind it. Never block a change on it.

The weights come from a research summary in [references/evidence.md](references/evidence.md). Read that file before telling anyone a rule is proven, or when someone disputes one. Even the best-supported rules rest on small studies, often of students, mostly outside TypeScript.

## Write it

### Names

- **Require:** a name matches the value's type and behaviour, including singular or plural. `targetString` holding a number misleads more than `x` would.
- **Require:** a function's name admits its side effects.
- **Prefer:** meaningful domain words, above all for parameters and exports. Choose the ideas the name must carry, then spell them; length alone helps nobody.
- **Prefer:** a unit in the name where a wrong guess is possible, as in `retryDelayMs`.
- **Convention:** booleans read as questions (`isHidden`), functions as actions, and one word serves one idea.
- Short loop variables and familiar abbreviations are fine. Follow the language's casing without debate.

### Expressions and control flow

- **Require:** no assignment used as a value, comma operator, `&&` or `||` used to run statements, or `++` and `--` buried inside a larger expression.

  ```ts
  // Hard to read
  isReady && start()
  items[count++] = next
  // Plain
  if (isReady) start()
  items[count] = next
  count += 1
  ```

- **Require:** braces around blocks and formatter-controlled indentation.
- **Prefer:** a named intermediate value for a compound expression, but only when the name explains it. A vague name makes things worse.
- **Prefer:** flat branches over tree-shaped nesting. One compound condition and the same checks nested read about equally well.
- **Prefer:** positive conditions. Negating a whole group, as in `!(a || b || c)`, invites errors.
- **Prefer:** conventional loops that count up between usual bounds.
- **Prefer:** `const`, and one purpose per variable.
- **Prefer:** an `if` over a ternary that is long or nested. A short simple ternary is fine.
- **Convention:** handle exceptional cases first and return early.
- **Convention:** name the parts of a long regular expression, or show one example of what it matches. Give an unexplained number a named constant that states its reason.

### Functions and files

- **Prefer:** extract a function when its name lets a reader skip the body.
- **Prefer:** merge two pieces when a reader must open one to understand the other. Many tiny, entangled helpers cost jumps.
- **Convention:** one job per function, written at one level of detail. Avoid boolean arguments that switch behaviour.
- **Convention:** keep one decision in one module, and build only for today's callers.
- **Convention:** order a file the way its neighbours do. Without a local habit, put the public entry first.
- Size limits are warnings that prompt a look. No study justifies a hard maximum.

### Comments

- **Require:** comments are true, and change in the same commit as their code.
- **Prefer:** record what code can't say: the reason, the constraint, the invariant, an exported function's contract.
- **Prefer:** delete comments that restate the code, and commented-out code.

### Types (TypeScript)

- **Require:** no `any` where `unknown` or a real type works, an evident reason for each `as` and `!`, and every promise handled. Writing `void` before a promise silences the lint rule and handles nothing.
- **Prefer:** explicit types on exported functions and domain shapes. Rely on inference for obvious locals.
- **Prefer:** simple types over clever mapped or conditional ones.

### Errors and tests

- **Convention:** an error says what failed and on which input, and keeps the original cause. Avoid silent fallbacks.
- **Convention:** a test name states a behaviour, and the test shows its setup, action and expected result without tracing helpers.

## Review it

`/code-review` hunts bugs and checks the spec. This review finds places where a correct program still makes its reader stop, jump or guess.

### 1. Pin the change

Take the fixed point or pull request from the arguments. Without one, compare against the default branch: `git diff <fixed-point>...HEAD`. Stop if the diff holds no code.

Read the coding standards and the neighbouring files in the same folder. Skip whatever a formatter or linter already enforces.

### 2. Read cold

Authors can't see their own gaps, because they remember what the code means. Hand the read to a fresh subagent that gets the diff command and this file, and none of the author's reasoning. If you are that reader, or no subagents exist, read it yourself, and say in the report who read it.

Read each changed file from the top before opening its tests, spec or PR description. Note what you believe each part does. Then check those beliefs against the tests and the task description (issue, todo or PR). Every wrong guess, reread or jump to another file is a candidate finding.

### 3. Judge

Work in this order: does the design fit, can the code be understood without rereading or asking, then names, comments and unneeded code.

- Name the likely misreading or the missing information. "`load` checks an address and loads nothing" is a finding; "this feels messy" is not.
- Rank by how long a new reader would be stuck, and weigh Require findings first.
- Complexity scores and line limits show where to look. They can't show that code is understandable.
- Your own sense that something reads better is a prompt to find the reason. Opinions and measured understanding often differ.
- Where you needed an explanation, ask for clearer code or a comment. An answer given only in review helps no later reader.

### 4. Report

Keep to ten findings, one per cause. Put leftovers in one "Nits" line.

```markdown
## Readability: <verdict in one sentence> (read by: <fresh subagent or myself>)

1. [Require|Prefer|Convention] `path:line` <what a reader would get wrong>
   Fix: <the new name, shape or comment, with a short snippet if it helps>

Nits: <optional>
Possible bugs, for /code-review: <what you saw, or "none">
Left alone: <anything odd that has a good reason, or "nothing">
```

Say so plainly when the code reads well. An empty list is a valid result.

### 5. Fix, when asked

A readability fix keeps behaviour unchanged. Rewording a message is fine unless a test or caller matches on it. Commit these fixes apart from behaviour changes, run the repository's checks, and list each finding with its fix in the commit message. Fix a bug found on the way as a separate change, with its own test.
