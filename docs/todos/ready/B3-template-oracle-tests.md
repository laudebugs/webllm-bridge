# B3: Pin the official chat templates and test prompts against them

| Field | Value |
|---|---|
| ID | `B3` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D3, D11 |
| Depends on | B1 |
| ADRs | None |
| Branch | `test/b3-template-oracle` |
| PR title | `test(templates): pin upstream chat templates and add the jinja oracle` |
| Size | M |
| PR | — |

## Goal

Each handler's prompt must match what the model was trained on. This todo pins the official chat templates and `mlc-chat-config.json` files of the first families, and adds a test helper that renders a conversation with `@huggingface/jinja` and compares it, character for character, with the prompt the bridge will send through WebLLM.

## Context

- buildanagent's `apps/manual/spikes/tool-calling/native-cases.ts`, `webllm-conversation.ts` and `apps/manual/test/native-formats.test.ts` already do this for four models (80 tests). Copy them under the MIT option.
- WebLLM wraps chat messages with its own `conv_template`, so the comparison must go through the port of WebLLM's prompt path (`webllm-conversation.ts`).
- Plan D11: upstream files stay Apache-2.0 with notices.

## Scope

**In scope:**

- `test/fixtures/upstream/<model>/` for Qwen3 1.7B, Qwen3 4B, Qwen3.5 2B, MiniCPM5 2B, SmolLM3 3B, Ministral 3 3B, LFM2.5 1.2B: `chat_template.jinja` (or `tokenizer_config.json`) and `mlc-chat-config.json`, each at a recorded revision.
- `test/fixtures/upstream/pins.json`: repo, revision, file, SHA-256 for each file; a test fails when a file's hash differs.
- `LICENSE-APACHE` at the repo root and `THIRD-PARTY-NOTICES.md` listing each fixture.
- `src/testing/webllm-prompt.ts`: the port of WebLLM 0.2.89's chat prompt path.
- `test/helpers/oracle.ts`: `renderOfficial(model, messages, tools, options)` and `renderViaWebLLM(model, engineMessages)`.

**Out of scope** (name the todo that covers it):

- The handlers that produce the prompts (B4–B7): this todo adds the helper and a smoke test with a hand-written prompt for Qwen3.

## Target files

| File | Change |
|---|---|
| `test/fixtures/upstream/**` | (new) pinned templates and configs |
| `test/fixtures/upstream/pins.json` | (new) |
| `LICENSE-APACHE, THIRD-PARTY-NOTICES.md` | (new) |
| `src/testing/webllm-prompt.ts` | (new) port of WebLLM's prompt path |
| `test/helpers/oracle.ts` | (new) |
| `test/oracle.test.ts` | (new) hash checks and a Qwen3 smoke test |
| `package.json` | add `@huggingface/jinja` as a dev dependency |

## Steps

- [ ] Fetch each file at a fixed revision; record revision and SHA-256 in `pins.json`.
- [ ] Copy the WebLLM prompt-path port and its tests; check it against WebLLM 0.2.89's `conversation.ts`.
- [ ] Write the oracle helper.
- [ ] Write the hash test and one Qwen3 smoke test.
- [ ] Write the notices.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A fixture edited by hand | hash test fails and names the file |
| Template that raises on a `tool` role (Gemma 3) | oracle surfaces the template's error, not a crash |
| SmolLM3's newline count differs from WebLLM's wrapping | test records the known difference with a comment naming it |

## Acceptance criteria

Seven models pinned, hashes checked, the oracle renders a tool-using conversation for each, and the Qwen3 smoke test passes.

## Tests

Vitest: one hash test per file, one render per model, the smoke test.

## Verification

```sh
make check
make test
```

## Docs to update

`THIRD-PARTY-NOTICES.md`, `docs/agents/layout.md` for `test/fixtures/upstream/`.

## Risks and open questions

Meta and Google repos are gated; this todo pins none of their files. Llama and Gemma wait for a later todo.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
