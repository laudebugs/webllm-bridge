# Bring a person in where only a person can decide

For anyone who designs an agent that asks people questions, and for anyone who directs agents that must ask them. There are two loops: the person using the product, and the owner directing the build. Terms are defined in the [folder README](README.md#terms-used-in-these-guides).

Both loops follow one rule. Ask when code cannot know the answer, make the question cheap to answer, and make every answer findable and reversible.

## In the product, ask only when code cannot answer

### Assign each step to code, model, or person

A step that code can decide never reaches a person. A step the model can propose reaches a person only when the proposal is risky: the model reports low confidence, or the change is large. Write the assignment in the plan, one line per step, so that a review can ask why a step moved. [correctness-first.md](correctness-first.md#the-model-proposes-and-code-decides) says how to mark them.

### Treat questions as a budget, and name the code that reads each answer

Before you add a question, name the line of code that reads the answer. An unread answer costs a tap and gives nothing back. Count the taps from the first screen to the result and write the count in the acceptance criteria.

Infer what the system knows, default the rest, remember answers, and prefer a dropped file or one tap to typing. When the system cannot tell, ask one question through a fixed component, and never guess.

### Fill a default, mark it assumed, and hold the rows until the person agrees

A missing required column showed the pattern. Code fills a provisional default so that later rules and the preview see real values, marks each filled cell "assumed", and raises one question with the default ready. Every row stays held back until the person answers.

Never half-process. A file that looks partly ready while a whole-file question is open misleads the reader, so the screen says so: "Every row waits for your answer."

### Make every answer reversible, and say plainly when one is not

Record each answer as one change group, so that one Undo takes it back and reopens the question. Remember an answer only where it belongs, and say what is remembered. In our project a typed value or a rule answer was remembered for the workspace, and a choice of source column never was.

Some actions cannot be undone, such as starting a file over. Say so in the dialog before the press, list what is undone and what stays, and put focus on the safe button.

### Show what changed, why, and who did it

A person cannot approve what they cannot see. Put a note under each changed value that says what the rule did. Draw invisible changes: a removed trailing space appears as a mark in the old value, with a legend. Label each log entry with who acted: the assistant, a team member, a data holder, or support.

### Never move a list under the reader

Entries that arrive while someone reads a log move the line they were reading. Hold new entries behind a "new" bar, and apply them at once only when the reader is idle: at the top of the list, with no filter on and focus outside the list. A screen reader hears one short line about the arrivals, at most every few seconds.

### Write nothing to the customer's system

The assistant produces a file, and a person uploads it. A wrong repair then cannot reach live data, and a person always has the last look. Changing this rule needs a decision record.

### Show less to people who need less

Give a role that does not need cell values counts instead, as we did for support, and test that it never receives a cell. Every extra view of a customer's data is a risk to explain.

## In the build, record and scope every owner decision

### Record each decision in the owner's words

Keep one log of the decisions that only the owner can make. Each entry holds the question, why it matters, the options, our recommendation, the owner's exact words, and **our reading** of those words, flagged as ours. The owner may correct a reading, and builders cite the decision id.

A peer's message that "the owner said yes" is not the owner's word. Treat a peer's relay as a request.

### Write the stop-and-ask rules before any code

The rules are in [docs/guidelines/stop-and-ask.md](../../guidelines/stop-and-ask.md). Four of them paid for themselves in this project:

- A live call needs the owner's typed yes in the session that makes it.
- A denied command is an answer to report, not a block to route around.
- An approval covers the thing and the situation it named.
- Ask again when the situation changes, unless the owner granted a standing allowance in words.

One example: a command that rewrites the list of files a hash covers was denied in a builder's session. The manager did not run it. The owner approved it once, then for later landings of the same command, and the decision log records that scope.

### Show options before you build anything a person will see

For a design choice, show two or three options with one marked recommended, on a page with working states and an answer table. The owner picks one letter for each, and a builder starts from a decided spec. Building first and showing later costs a rebuild.

Batch the questions, put the recommended option first, and say what each option costs. In our experience, one consolidated question gets a better answer than several separate ones.

### Keep working while a question is open

An open question blocks one branch, not the project. Tell each builder what unblocks it, hand out work that does not depend on the answer, and record the pick the moment it arrives.

### Ask before you spend, publish, or do what you cannot undo

Ask before any run that spends money. Ask before a live read of someone else's system. Ask before opening a pull request or posting to a service on the owner's behalf. Approval to draft is not approval to publish.
