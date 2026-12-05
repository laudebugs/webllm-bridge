# Make code decide, measure the model, and write down what you did not run

For engineers who build a workflow in which a model does part of a job on data that must come out right. Read it before you write the first prompt. Terms are defined in the [folder README](README.md#terms-used-in-these-guides).

A model that fixes a messy file looks good in a demo and tells you little about your product. Keep the answer checkable: code owns every guarantee, a version without the model proves what the model adds, and every claim of "tested" says what ran.

## The model proposes and code decides

Before you write a prompt, name the one job the model does better than code. Mark each step of the workflow as code, model, or person. For each model step, write one sentence on what a rules-only version would get wrong. A workflow of seven steps may need the model in two or three.

Give the model no tool with a side effect. Take its answers through strict tool calls with a schema, and check every answer against the specification before it reaches an output. A free-text answer that code then parses fails on the first long input.

## Four guarantees belong in code, each with a test that breaks it on purpose

- **Conservation.** Every input record appears in the output, in a held-back list with a reason, or in an excluded list with a cause, exactly once. Write the formula down and test it as a property. A model that drops a hard record looks like a model that fixed it.
- **Provenance.** Every output value carries its source and the step that produced it. A value with no provenance counts as invented.
- **Hold back, never guess.** When code cannot repair a record safely, it holds the record and asks a person. Count held-back records apart from passing ones, so that no version raises its pass rate by holding back more.
- **Untrusted input.** Treat the content of a user's file as data. A cell can carry instructions for the model or a formula for a spreadsheet program. Fuzz every place where untrusted text meets a header, a file name, a log line, or a prompt.

## Put every side effect behind a port, and inject time, ids, and randomness

In this project the model, the file store, the clock, and the id source were ports with scripted doubles from the first week. A server route, a seed command, and a reset were then testable offline and deterministically. Retrofitting a clock into a route is how flaky tests begin.

Make the test setup refuse to start when it would be dangerous. Ours refuses to start when a real model API key is set in the environment or when certificate checks are off, and a test's `fetch` to any host but the local machine is rejected.

## Build the rules-only version first, then measure the model against it

Build the version without the model and keep it. It costs nothing, runs in a fraction of a second, and shows how far plain code goes. Add the model behind a switch so that both versions run on the same input with the same checks. The ladder in the README is this idea in four rungs.

Expect the answer to disappoint you. On test files that our own generator made, rules alone nearly matched the full workflow, so that test could not show the model's value. The finding was useful, and it came only because the baseline existed.

## A test set built by your own generator flatters your rules

Our generator took its heading wording from the same synonym table that the rule-based matcher read, so the rules could not fail on it. Build a second set with wording, languages, and forms the rules have never seen. Choose its files by a rule written down before any model run.

Seal a held-out set. A hash over its files, a runner that refuses them without a named gate and person, and a log of every opening made each use of the set visible. A set that has been peeked at cannot be un-peeked.

## Cap live runs, pilot first, and size the cap from the pilot

Give the runner a run id for each call, a log with one line each, a cap that stops cleanly, and a resume that repeats only what the log lacks. A dropped connection stopped three attempts at one long run before the runner could resume. A runner that keeps run ids and resumes in the same folder finishes without paying twice.

Project the cost, then measure it with a small paid pilot. Our projection charged every call its whole output limit and came out several times above the real cost. Set the cap from the measurement, with a reserve.

## Give every vocabulary one home, and let a test compare each consumer with it

The seeded people, the template columns, the screen copy, and the generator's pattern list each had one home. A test compared each consumer with that home, so a new pattern failed a check instead of being forgotten.

- Keep every name a test needs in one module that the specs import.
- Put every screen string in a copy table with an id, and pin the code's text to its row with a test. A reworded row then fails the build until the code agrees.
- Generate what a source can generate, and fail a test on a hand edit of the output.
- Know what your stamp covers. If it covers helper scripts, ordinary work breaks it. List the covered paths in each todo before the first edit, batch changes to them, and rebuild the stamp once.

## Keep facts where a script can count them, so a wrong count cannot hide in a hand edit

Every factual claim in a document gets a row in a fact-check log: an id, the claim, the source, and a verdict (confirmed, corrected, or unverified). A script recounts the rows against one totals line. [scripts/check-fact-log.mjs](../../../scripts/check-fact-log.mjs) does this, and its `--write` flag rewrites the totals.

Never renumber a row. Correct a wrong claim in place and give the correction its own row. A claim checked only against an abstract, or taken from a peer's message, stays unverified until someone reads the source.

## Say what you did not run, and keep the list

The owner may skip test runs to move faster. That is the owner's call, and the work then needs a ledger. Tests that are written and never run are a debt, and a ticked box hides it.

- Mark every outcome "written, not run" or "ran, passed".
- Keep one held todo that lists every unrun test file with its command, plus every browser check nobody made.
- Have a fresh reader reproduce the logic of an unrun test in a probe script. In one round, builders reported that this found tests that would have failed.

With test runs paused, the team kept lint, type checks, and one deep review per change, and landed many changes in a day. Reviews caught defects the static checks missed, such as a lost keyboard focus after a failed call and copy that differed from its row (builder-reported). The cost was a growing list of checks nobody made.

## A fresh reader beats self-review, if you send only the diff and the intent

Give the reviewer the diff, the intent, and the checks to make. Do not give your conclusion: an agent handed your hypothesis tends to confirm it. In this project a fresh reader found an important defect that the builder had missed on most branches.

Look for tests that set up a state a user would not have. One end-to-end test focused a button before pressing it, which hid the lost keyboard focus after a failed call. [running-several-agents.md](running-several-agents.md#review-each-branch-with-a-fresh-reader) covers how to run these reviews.
