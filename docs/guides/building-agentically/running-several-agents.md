# Run several agents with one manager who lands the work

For a lead who directs more than one agent session on one repository. The pattern below let a manager and five builders land many changes a day without losing the thread. It rests on three rules: builders never land, every handoff is complete, and shared files are derived or merged by script. Terms are defined in the [folder README](README.md#terms-used-in-these-guides).

## Builders never land; one manager does

Each builder works in its own worktree on its own branch and reports its tip: the commit id, the base it started from, and the text for the squash commit. The manager squashes by commit id in a landing worktree and runs the gates. A branch name can point at an old commit after a rebase, so an id is the only safe handle.

The manager also keeps a read-only folder that follows `main` by fast-forward only, so that the owner and the board always read the same state. Never edit in it. A todo file moved there by mistake had to be undone before the next landing.

## A handoff carries the tip, the base, and the squash text

Ask for all three in one message, with `main` merged into the branch just before sending. A tip behind `main` makes the manager redo the conflicts. Also ask for:

- what was checked and what was not run;
- the changed files that a stamp or hash covers;
- anything the builder decided that someone else must confirm.

## Read the gate's result before you commit

Landing runs the same checks every time: no merge markers, the fact-log recount, the id and copy tests, and the todo index. A chain such as `check; check; commit` commits when a check fails. In this project one landing was committed with two failing copy tests because the shell chain did not stop. Chain the commit with `&&`, or read the output first.

## Shared append-only files conflict on every merge, so derive their counts

A fact-check log and a todo index conflicted on nearly every landing. Each branch added rows at the end and edited one totals line. Do not keep a count that every branch edits. Where you must, keep both sides' rows and fix the totals by running the recount script.

Never resolve such a file by taking one side. Read the diff of any file resolved that way, because it loses rows without a sound. When a builder's branch carries an older copy of the file, take `main`'s copy and re-add the builder's own rows.

## Draw the file-overlap map before you hand out work

Two builders on one file mean rebases, not speed. A shared header, a shell, or a copy file serialises everything that touches it.

- Split a todo at the files other branches touch. Land the free part at once and write the rest, and its trigger, into the todo.
- Give the builder at the head of a chain a lighter load.
- After a squash lands, start the next part on a fresh branch from `main`. Never merge `main` into a branch whose commits already landed as a squash, and never hard-reset to escape one.
- A branch stacked on an unlanded branch carries those commits. Say so in the handoff, and expect the squash to include them.

## Check a builder's claim against the source before you land the document that states it

In this project one builder's spec said that a server read counted every held row, while another builder had reverted that very change after a review. Documents get written from relays, and a relay is a lead to check, not a fact. Land a document only after you have checked its claims, mark relayed facts unverified, and send corrections back before the merge.

## Review each branch with a fresh reader

Run an independent review on every branch, and give the reviewer the diff and the intent. Count the confirmed findings. When more than six were confirmed, run a second round at lower depth. Record the findings and fixes in the commit.

When a builder's own review is a read of their own diff, say so in the landing note and ask for an independent one.

## A hold needs an owner and a line

Name what a held branch waits for, who answers, and what the builder does meanwhile. A permission denial in a builder's session is a question for the owner, not a workaround for the builder. Message the owner, record the answer with its scope, and tell the builder.

## Name each session after its work

A name such as `<Account>::<Project>::<Session> - [<todo>:#<PR>]` lets the owner tell several terminals apart. The [session-name skill](../../../.agents/skills/session-name/SKILL.md) sets it.
