# B11: Add a Vercel AI SDK LanguageModelV4 provider

| Field | Value |
|---|---|
| ID | `B11` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D8 |
| Depends on | B8b, B9, R1 |
| ADRs | None |
| Branch | `feat/b11-ai-sdk` |
| PR title | `feat(ai-sdk): add a LanguageModelV4 provider` |
| Size | M |
| PR | — |

## Goal

**Release: 0.2.** Plan §5 moved this todo out of 0.1; start it after R1 unless M0 or M3b says otherwise.

`webllmBridge(engine).languageModel(modelId)` implements the AI SDK's `LanguageModelV4`, so `generateText`, `streamText` and `ToolLoopAgent` use a local model with tool choice and streamed tool input, two features the fetch route expresses less well. In 0.1, AI SDK users reach the bridge through `createOpenAI({ fetch }).chat(id)`; this provider adds native tool choice and typed stream parts.

## Context

- `@ai-sdk/provider` 4.0.40 with `ai` 7.1.1 define `LanguageModelV4`: `specificationVersion: 'v4'`, `provider`, `modelId`, `supportedUrls`, `doGenerate`, `doStream`; stream parts include `tool-input-start/delta/end` and `tool-call` ([notes/api-surfaces.md](../../research/open-model-tool-calling/notes/api-surfaces.md)).
- `@browser-ai/web-llm` 3.0.4 is the existing provider; ours differs by honouring `toolChoice`, parallel calls and native formats.

## Scope

**In scope:**

- `src/ai-sdk/index.ts`, exported as `webllm-bridge/ai-sdk`, with `@ai-sdk/provider` as an optional peer dependency.
- Prompt conversion from `LanguageModelV4Prompt` to the bridge's messages; `toolChoice` mapping; `responseFormat` mapping; warnings for unsupported settings (`topK`, `presencePenalty` and the like).
- Stream parts: `stream-start`, `text-start/delta/end`, `reasoning-start/delta/end`, `tool-input-start/delta/end`, `tool-call`, `finish` with usage.

**Out of scope** (name the todo that covers it):

- Image and file parts: rejected with an unsupported-feature warning.

## Target files

| File | Change |
|---|---|
| `src/ai-sdk/index.ts` | (new) |
| `src/ai-sdk/convert.ts` | (new) |
| `test/ai-sdk/*.test.ts` | (new) with `ai`'s `generateText`, `streamText` and a two-step tool loop against the fake engine |

## Steps

- [ ] Write the provider and the converters from the pinned `.d.ts`.
- [ ] Map stream parts from B8a's events.
- [ ] Test with `ai` 7.1.x end to end.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| `toolChoice: {type:'tool', toolName:'x'}` | hard constraint for x |
| Image part in the prompt | unsupported-feature warning, then the call throws an error that names the part type |
| Abort signal | stream ends with an abort error |
| Model emits text then a call | text parts then tool parts in order |

## Acceptance criteria

`generateText` with `stopWhen` runs a two-tool loop to completion on the fake engine, and `streamText` yields the parts in order.

## Tests

Vitest, at least 20 cases.

## Verification

```sh
make check
make test
```

## Docs to update

None.

## Risks and open questions

The V4 spec may move within `@ai-sdk/provider` 4.x; pin the dev dependency and test the peer range in CI.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
