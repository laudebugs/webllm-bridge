# Research

Evidence behind plans. Research feeds a plan; a plan feeds todos.

One folder per topic:

```
research/<topic>/
  README.md              the report: thesis as the title, versions "as of <month year>", what was and was not verified
  fact-check-<topic>.md  claim-by-claim verdicts (format below)
  notes/                 raw per-subtopic material; the report and fact-check supersede notes where they disagree
```

Add each topic below in the same PR.

| Topic | Summary |
|---|---|
| [open-model-tool-calling](open-model-tool-calling/README.md) | How any open model in WebLLM can do OpenAI-compatible tool calling: WebLLM's limits, each family's tool-call format, prior art, reliability evidence and our earlier measurements |
| [cpu-real-model-tests](cpu-real-model-tests/README.md) | Which CPU engine runs real open models in CI on every pull request: node-llama-cpp, a pinned llama-server and Transformers.js compared on determinism, tokenizers, cross-machine text, speed on a hosted runner, install and download cost, model availability per family and a per-PR budget |
| [raw-prompt-path](raw-prompt-path/README.md) | Whether WebLLM's raw-prompt path sends each official chat template token for token, and how its stop strings and streaming behave, on four models |
| [format-choice-experiment](format-choice-experiment/README.md) | Whether small models fail to call tools because of the prompt format or the forced call-or-answer choice, on Qwen3.5 2B, MiniCPM5 2B and SmolLM3 3B: the forced choice moved no model, the envelope beat the native format on Qwen3.5, no pair passed, and prose instead of a call caused most failures |
| [scaffold-origins](scaffold-origins/README.md) | What three prior projects did, and what this scaffold took from each |

## Cite, date, and say what was not verified

- Cite a source for every factual claim. Prefer primary sources. Mark claims taken from search summaries as secondary.
- A research paper's claim is checked against the whole paper, not only its abstract. An abstract-only check is unverified, not confirmed.
- State plainly what was not run or verified. "Nothing here ran code" is a valid sentence.
- Raw drafts from another tool stay unreviewed until they pass the pipeline below.

## Every document passes a five-step pipeline

1. Draft with `/writing`.
2. Fact-check every claim against a primary source and log it.
3. Review the whole document with `/writing-review`.
4. Fix every finding.
5. Re-check every claim a fix touched; check that all relative links and anchors resolve.

Fact-check long documents section by section, right after each is written.

## Fact-check log format

```markdown
# Fact-check: <topic>
Date: YYYY-MM-DD · Scope: <what> · Legend: ✅ confirmed · ✏️ corrected · ⚠️ unverified

| # | Claim | Verdict | Source and reason |
|---|---|---|---|
| T31-1 | "X supports Y since v2" | ✅ | docs, "Changelog", v2.0.0 |
```

Row IDs are `<todo id>-<n>` so parallel PRs never collide; the checker also rejects an id reused in a different log. Never renumber. Correct a wrong claim in place and give the correction its own row, so every change stays visible.

Copy [TEMPLATE-fact-check-log.md](TEMPLATE-fact-check-log.md) for a new log. It has one `**Totals:**` line, and `make check-docs` runs `scripts/check-fact-log.mjs`, which fails on a repeated id, a row with no verdict mark, a leftover merge marker, or a Totals line that does not match the rows. When two branches add rows, merge both sets and run `node scripts/check-fact-log.mjs --write` to fix the line; never resolve the conflict by taking one side.
