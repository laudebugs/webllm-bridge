# Format or forced choice: the forced choice moved no model, and only Qwen3.5's native-forced pair lost to the envelope

- **Status:** complete. The runs ended 2026-12-07, and this report applies the rules fixed in [hypotheses.md](hypotheses.md), committed in `7760ddd` before the first run.
- **Todo:** [M0](../../todos/done/M0-format-choice-experiment.md)
- **Plan:** [build-the-bridge.md](../../plans/build-the-bridge.md), D5 and §5
- **Raw results:** [results/](results/README.md), one JSON line per run

When a small model fails to call a tool, is the prompt format to blame, or the forced choice between a call and an answer? On Qwen3.5 2B, MiniCPM5 2B and SmolLM3 3B, the forced choice made no difference that the rules count, on any model. The format mattered on two models, in opposite directions: on Qwen3.5, the envelope beat the native format under a forced choice, and on MiniCPM5 the native format led at screen level only. No pair came near the 80% pass mark; the best full run reached 40%. The main failure everywhere is the model answering in prose when it should call a tool, which neither factor fixes. The plan therefore keeps 0.1 as written (the envelope and hermes-json), keeps B6 and B7 in 0.2, and leaves D5's lazy native strategy as it is.

## No pair passes, and the best full run reaches 40%

Every rate below is finished runs, with its 95% Wilson interval. A **pair** is one model in one cell. A run **finishes** when the model calls at least one tool, every call is valid and runs, and the model answers within the listing's step cap.

**Screens**, each of the 19 listings run once:

| Model | envelope-forced | envelope-lazy | native-forced | native-lazy | Spread |
|---|---|---|---|---|---|
| Qwen3.5 2B | 9/19, 47% (27–68) | 6/19, 32% (15–54) | 1/19, 5% (1–25) | 4/19, 21% (9–43) | **8** |
| MiniCPM5 2B | 9/19, 47% (27–68) | 6/19, 32% (15–54) | 13/19, 68% (46–85) | 13/19, 68% (46–85) | 7 |
| SmolLM3 3B | 13/19, 68% (46–85) | 13/19, 68% (46–85) | 12/19, 63% (41–81) | 12/19, 63% (41–81) | 1 |

No screen reached 16 of 19, so no pair earned a full run on its own score. Qwen3.5's screens spread widest, so all four of its pairs got full runs.

**Full runs**, 95 fresh runs each, five per listing:

| Qwen3.5 2B pair | Finished | Rate (interval) | Screen check (run 0 of each listing) |
|---|---|---|---|
| envelope-forced | 38/95 | 40% (31–50) | 5/19 |
| envelope-lazy | 22/95 | 23% (16–33) | 4/19 |
| native-lazy | 20/95 | 21% (14–30) | 4/19 |
| native-forced | 14/95 | 15% (9–23) | 1/19 |

No screen check differed from its screen by more than 4, so the rule's flag did not fire. Envelope-forced fell from 9 to 5, exactly the limit, which shows how loose one 19-run screen is.

## The forced choice moved no model; the format moved two, in opposite directions

The rules judge each factor per model, at both levels of the other factor. With full runs on both sides, a difference counts as a direction when the two Wilson intervals do not overlap. With a screen on either side, it counts at a difference of 4 or more of 19.

| Model | Format, forced choice | Format, lazy | **Format** | Choice, envelope | Choice, native | **Choice** |
|---|---|---|---|---|---|---|
| Qwen3.5 2B (full) | envelope ahead: 31–50 against 9–23 | none: 16–33 against 14–30 | **envelope ahead, full-level** | none: 31–50 against 16–33 | none: 9–23 against 14–30 | **none** |
| MiniCPM5 2B (screen) | native ahead, 13 against 9 | native ahead, 13 against 6 | **native ahead, screen-level** | none, 9 against 6 | none, 13 against 13 | **none** |
| SmolLM3 3B (screen) | none, 13 against 12 | none, 13 against 12 | **none** | none, 13 against 13 | none, 12 against 12 | **none** |

No factor points opposite ways at the two levels of the other, so no model shows an interaction. On Qwen3.5, forced against lazy within the envelope came close: 40% against 23%, but the intervals overlap at 31–33%, so the rule records no direction.

## Four of my five predictions were wrong

The hypotheses labelled these as my opinion, written before any run.

| Prediction | Result |
|---|---|
| The forced choice matters more than the format, counted in models with a direction | **Wrong.** The choice has a direction on no model, and the format on two. |
| Qwen3.5: forced beats lazy, and the format has no direction | **Wrong on both.** The choice has no direction, and the envelope beats the native format under a forced choice. |
| MiniCPM5: native beats envelope, and the choice has no direction | **Right**, at screen level. |
| SmolLM3: native beats envelope, and forced beats lazy | **Wrong on both.** Its four pairs sit within 1 of 19 of each other. |
| No pair passes | **Right.** The best rate is Qwen3.5 envelope-forced at 40% (31–50). |

## Prose instead of a call causes most failures

In every pair, the commonest failure is `no-tool-call`: the model answers in prose when the listing needs a tool. It accounts for 256 of the 286 failed full runs on Qwen3.5 (47 of envelope-forced's 57, 67 of envelope-lazy's 73, 75 of native-lazy's 75, and 67 of native-forced's 81). Neither the format nor the choice changes that. A forced choice lets the model pick between a call and an answer, but it cannot make the model pick the call. Qwen3.5's native-forced pair also hit the 300-second timeout 12 times, more than any other pair, which helps explain why it scored lowest.

## Each outcome row sets a default or leaves the plan as written

| Outcome row in the hypotheses | Fires? | Change |
|---|---|---|
| A pair passes | No | None. |
| No pair passes for a model | Yes, all three | The registry marks all three models unsupported for tool calling, and M3b's table publishes each one's best measured rate. Defaults: Qwen3.5 takes `envelope-forced`, its best full run. MiniCPM5 and SmolLM3 have no full runs, so they also take `envelope-forced`. |
| The format has a full-level direction, native ahead | No | Qwen3.5's full-level direction favours the envelope, so B6 stays in 0.2. |
| The format has a screen-level direction, native ahead, on two or more models | No | Only MiniCPM5 shows one. |
| The format has no direction, or the envelope ahead, on every model | No | MiniCPM5's screen-level lead keeps this row from firing. |
| The choice has a full-level direction, forced ahead | No | None. |
| The choice has a full-level direction, lazy ahead, or no direction | Yes, all three | D5 and D6 stand as written. |
| An interaction, at full level | No | None. |

The rules have a gap: no row covers one model with a screen-level native lead while another model favours the envelope. In that case none of the format rows fires, and the plan stays as written, which matches the outcome of the "no direction or envelope ahead" row. That is my reading, not a rule.

## For 0.1 and 0.2: the envelope and hermes-json, then B6 and B7 for coverage

- **0.1 keeps the envelope and hermes-json.** The native format beat the envelope at full level on no model, so no native handler earns a place in 0.1.
- **B6 and B7 stay in 0.2, justified by format coverage.** MiniCPM5's native lead is a screen-level hint, not a measured effect.
- **D5's native strategy keeps its lazy trigger.** The forced choice did not help on any model, and it was the worst pair on Qwen3.5.
- **My opinion, beyond the rules:** these 2–3B models are not where the bridge will first pay off. As of December 2026, the only configurations in buildanagent's records to pass the 80% rule are the envelope on Qwen3 1.7B and 4B. M3b should give MiniCPM5's native pairs full runs, to test the screen-level hint, and add a 3–4B model of a newer family before 0.2 commits to B6's order.

## How the runs went, and what was set aside

- **Setup.** The runs used buildanagent's tool-calling spike: `e69319ad` for the first screen run of the five pairs that existed before, and `3ac69340`, with the review fixes, for everything else. The fixes change none of those five pairs' behaviour. Every run used WebLLM 0.2.89, `@buildanagent/sdk` 0.1.0-alpha.53, thinking off, a 1,024-token cap and a 300-second timeout. The browser was a headed Chrome 158.0.8127.108 with WebGPU on the owner's 16 GB Apple-silicon Mac (Metal 3). The runs took place on 2026-12-06 and 2026-12-07.
- **Known differences between cells.** Besides the format and the choice, the envelope-lazy history writes past calls with spaces (`{"type": "tool_call", …}`), because its trigger needs that spelling, while envelope-forced writes them compactly. Native cells escape `$` for WebLLM and envelope cells do not, but none of the 19 listings sends a `$` to the model.
- **Excluded runs.** Fourteen screen runs went to [results/excluded/](results/excluded/README.md) with their reasons, and were rerun:
  - Qwen3.5 native-lazy, 8 runs: a dry run in another worktree rebuilt the shared listings folder in the middle of the screen. All 8 failed within one second.
  - Qwen3.5 envelope-forced, 6 runs: `GrammarMatcherInitError … Aborted()` hit `12-approval-gate`, then every later listing within 23 seconds, because WebLLM's grammar module stays broken after it aborts. The full run then hit the same error once, on the same listing, without the run of later failures. So the first of the 6 was probably the pair's own failure, an intermittent crash compiling that listing's schema. Counting it would move the screen from 9 to 8 of 19, which changes no decision. The full run's error counts as a failed run.
- **Load failures and the memory guard.** Swap on the Mac grew while a 2B or 3B model loaded beside other work, so the spike's memory guard stopped runs several times, and two loads timed out. The runner resumes, so these stops cost time, not runs. Load failures are recorded as `|load` lines and are not counted as runs.
