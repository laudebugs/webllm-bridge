# Set up the first week so the project cannot drift

For a lead who starts a project that agents will build. Each line is a decision to make or a file to create, in an order that puts the cheapest protections first. The other guides in this folder give the detail; terms are in the [folder README](README.md#terms-used-in-these-guides).

## Day 1: write down what must never happen

- [ ] Write the data policy and the stop-and-ask rules at the top of `AGENTS.md`: live calls, money, secrets, shared services, and what a denial means ([stop-and-ask](../../guidelines/stop-and-ask.md)).
- [ ] Say whether data is synthetic or real, and where each may live. Keep downloads in a gitignored folder and never in the repository.
- [ ] Create the owner-decision log, and decide who records an entry: the manager, with the owner's words and a flagged reading.
- [ ] Create the fact-check log from [the template](../../research/TEMPLATE-fact-check-log.md), and run `make check-docs` ([why](correctness-first.md#keep-facts-where-a-script-can-count-them-so-a-wrong-count-cannot-hide-in-a-hand-edit)).

## Day 2: build the first slice and the gates

- [ ] Define the ports for the model, the store, the clock, and the ids, with scripted doubles. Reach a first green test offline ([why](correctness-first.md#put-every-side-effect-behind-a-port-and-inject-time-ids-and-randomness)).
- [ ] Build the thinnest end-to-end slice on the rules-only version. Add the model behind a switch afterwards.
- [ ] Make one command run the checks, and keep it fast under load. Note which tests are load-sensitive.
- [ ] Make the test setup refuse to run when a real API key is set or outbound traffic would leave the machine.
- [ ] Put every vocabulary in one file with a test that bans a second spelling: names, screen copy, template columns.

## Day 3: fix the way work moves

- [ ] One worktree and branch per todo, a claim in the first commit, and a landing rule: who squashes, and what a handoff carries ([why](running-several-agents.md#a-handoff-carries-the-tip-the-base-and-the-squash-text)).
- [ ] Draw the file-overlap map of the first ten todos and order them by it. Mark the ones that split.
- [ ] Set the review habit: a fresh reader, the diff and the intent only, one or two rounds, and what a finding costs to fix.
- [ ] Agree what a builder reports when a test was not run, and create the held todo that lists every unrun test and unchecked browser step ([why](correctness-first.md#say-what-you-did-not-run-and-keep-the-list)).

## Day 4: start the evaluation before you tune the prompts

- [ ] Build the ladder, run it on the same files with the same checks, and keep every rung ([why](correctness-first.md#build-the-rules-only-version-first-then-measure-the-model-against-it)).
- [ ] Build a second test set that your own generator did not make, and seal a held-out set behind a gate.
- [ ] Write the projection command and the spend cap. Run a small paid pilot with the owner's yes, then set the cap from it.
- [ ] Decide what is stamped, and list those paths in each todo before its first edit.

## Day 5: show the work, then adjust

- [ ] Run the whole suite once on a quiet machine and record the baseline numbers.
- [ ] Walk the demo as someone who did not build it, on seeded data, before a stakeholder sees it.
- [ ] For every design choice a person will see, show two or three options and record the pick as a decision before building ([why](human-in-the-loop.md#show-options-before-you-build-anything-a-person-will-see)).
- [ ] Review the decision log: every entry cites the owner's words, and every reading is flagged as ours.
