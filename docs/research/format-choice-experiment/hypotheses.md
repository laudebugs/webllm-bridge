# Format or forced choice: hypotheses and decision rules for the 2×2, fixed before any run

- **Date:** 2026-12-06, committed before the first run of the experiment. Nothing here changes after that run; a result that contradicts a prediction is reported as a contradiction.
- **Todo:** [M0](../../todos/ongoing/M0-format-choice-experiment.md)
- **Plan:** [build-the-bridge.md](../../plans/build-the-bridge.md), D4, D5, D6 and §5

When a small model fails to call a tool, is the prompt format to blame, or the forced choice between a call and an answer? buildanagent's native bridge changed both at once, so its mixed results cannot say ([research report, §Only a generic JSON envelope](../open-model-tool-calling/README.md#only-a-generic-json-envelope-on-qwen3-has-passed-so-far)). This experiment crosses the two factors on three models and runs every cell on the same harness and machine, within days of each other.

## The four cells cross the format with the choice

Every cell runs buildanagent's tool-calling spike: its 19 listings, each a scripted agent loop that must call at least one tool. The cells differ only in how the bridge prompts the model and constrains its reply.

| | **Forced choice:** the whole reply is either calls or an answer | **Lazy trigger:** free text until the call opener, then a constrained call |
|---|---|---|
| **Envelope:** buildanagent's JSON protocol, `{"type": "tool_call", …}` | `envelope-forced`: JSON mode with one schema per tool and an answer branch, as the manual bridge does today | `envelope-lazy` (new): the answer is plain text; the opener `{"type": "tool_call"` triggers a constraint to a known tool's name and arguments |
| **Native:** the family's own template and call format | `native-forced`: the reply is either a plain answer that never opens a call, or calls with only whitespace around them, as the Hermes families do today | `native-lazy`: `triggered_tags` on the family's opener, as the Qwen3.5 and MiniCPM5 families do today |

A **pair** is one model in one cell. Five of the twelve pairs exist in the spike: `envelope-forced` and `native-lazy` for Qwen3.5 and for MiniCPM5, and `native-forced` for SmolLM3. The other seven are new. Every pair is run fresh, so no number from earlier runs enters the comparison; earlier numbers appear below only as the basis of each prediction. D5 calls the format a **strategy**; this file says format.

The models are the spike's pinned WebLLM builds of Qwen3.5 2B, MiniCPM5 2B and SmolLM3 3B. Every cell uses WebLLM 0.2.89, thinking off, the spike's output cap of 1,024 tokens, its 300-second timeout and a headed Chrome with WebGPU on the owner's Mac. The report records the Chrome version, the machine and the commits of both repositories.

## A run finishes when the spike's classifier says so

A run is one listing run once. It finishes when the model calls at least one tool, every call parses and matches its tool's schema, every tool runs, and the model gives a final answer within the listing's step cap (buildanagent `apps/manual/spikes/tool-calling/classify.ts`). Any other run fails, and the classifier names its failure mode. A cell that cannot start, for example because WebLLM throws `GrammarMatcherInitError`, fails all its runs, and the error is its result.

## A screen decides which pairs get a full run

1. **Screen:** each pair runs each of the 19 listings once.
2. **Full run:** each pair whose screen finishes 16 of 19 or more runs each listing five more times: 95 fresh runs, not counting the screen. All four pairs of the model whose four screens spread widest also get a full run, so at least one model has every factor measured at full size. Spread is the gap between a model's best and worst screen. On a tie, the model with the higher best screen wins, then the first in the order Qwen3.5, MiniCPM5, SmolLM3.
3. **Screen check:** the first run of each listing within a full run makes a second screen of 19. When it differs from the first screen by more than 4, both are reported, because that spread shows the screen alone could not be trusted.
4. **Pass:** a pair passes when its full run finishes 76 of 95 or more (80%). Every rate is reported with its 95% Wilson interval. A screen alone never makes a pair pass: in buildanagent, SmolLM3's screen of 14 of 19 became 54 of 95 on the full run.

## Each factor's effect is the gap between two pairs that differ only in that factor

For one model, the format effect at a fixed choice compares that model's envelope and native pairs, and the choice effect at a fixed format compares its forced and lazy pairs.

- **Full-level evidence:** both pairs have full runs. A difference counts as a direction when their 95% Wilson intervals do not overlap; otherwise the factor has no direction there.
- **Screen-level evidence:** either pair has only a screen. The two screens are compared, using a full-run pair's first screen. A difference of 4 or more of 19 counts as a direction; less counts as none.
- **A factor has a direction for a model** when it points the same way at both levels of the other factor, and at least one of the two comparisons is a direction while the other is a direction or none. It has **no direction** when neither comparison is a direction.
- **An interaction** is when the factor's two comparisons are directions that point opposite ways. It replaces the factor's direction for that model.

## I expect the forced choice to matter more than the format

These are my predictions, from the earlier runs and the literature, written before any run. "Matters more" means that more of the three models show a direction for the choice than for the format.

- **Qwen3.5 2B:** forced beats lazy; the format has no direction. Basis: its native-lazy screen finished 6 of 19, against 11 for envelope-forced, and its failures were prose answers with no call. A forced choice stops that drift into prose.
- **MiniCPM5 2B:** native beats envelope; the choice has no direction. Basis: native-lazy finished 13 of 19, against 9 for envelope-forced.
- **SmolLM3 3B:** native beats envelope, and forced beats lazy. Basis: its build is trained on the Hermes format, and its native-forced full run finished 54 of 95 with 25 runs that never called a tool, which a lazy constraint would not reduce.
- **No pair passes.** As of December 2026, no configuration except the envelope on Qwen3 1.7B and 4B has passed the 80% rule. Two 2026 studies found that hard constraints cut accuracy on small models ("The Constraint Tax", arXiv 2605.26128; "Repair, Not Improvement", arXiv 2608.13959), which argues against expecting a forced choice to lift any pair past it.

## Each outcome changes a model's default or the plan's order

Rows about a factor use the direction defined above; "full-level" means the direction rests on full-level evidence. Screen-level directions are reported but change only the order of later work, not a default.

| Outcome | Change to the plan |
|---|---|
| A pair passes | That pair is the model's registry default (format and choice), and M3b remeasures it through this library. When two pairs pass, the higher rate wins; on a tie, the envelope. |
| No pair passes for a model | The registry marks the model unsupported for tool calling, and M3b's table publishes its best measured rate. Its default is the pair with the highest full-run rate, or `envelope-forced` when none has a full run, since the envelope holds the only passing record. |
| The format has a full-level direction for a model, native ahead | The qwen-xml handler (B6) moves into 0.1 if that model is Qwen3.5 or MiniCPM5 (§5). |
| The format has a screen-level direction, native ahead, on two or more models | B6 and B7 move ahead of other 0.2 work. |
| The format has no direction, or envelope ahead, on every model | 0.1 stays as planned: the envelope and hermes-json. B6 and B7 stay in 0.2, justified by format coverage, not by pass rate. |
| The choice has a full-level direction for a model, forced ahead | For that model, D5's native strategy uses the forced choice instead of the lazy trigger, and D6's `auto` does the same. |
| The choice has a full-level direction for a model, lazy ahead, or no direction | D5 and D6 stand as written for that model. |
| An interaction, at full level | The registry records the format and the choice per model, and the model's default is its best full-run pair. |
