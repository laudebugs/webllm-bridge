# Raw results of the format-by-choice experiment, one JSON line per run

Each file holds one pair, a model in one cell, as the buildanagent tool-calling spike wrote it: one line per run, plus a `|load` line when the model failed to load. Each line records its cell, including `format` and `choice`, the model build's revision, its outcome and the classifier's detail.

- [screen/](screen/README.md): the screens, each listing run once.
- [full/](full/README.md): the full runs, each listing run five more times, as 95 fresh runs.
- [excluded/](excluded/README.md): runs set aside as harness failures and then rerun, each with `excludedBecause` giving the reason. The report counts none of them.

The spike code is buildanagent `e69319ad` for the five pre-existing pairs' first screen runs, and `3ac69340` for everything else. The fix commits between them change none of those pairs' behaviour.
