# B3: Pin the official chat templates and test prompts against them

| Field | Value |
|---|---|
| ID | `B3` |
| Status | `ready` |
| Plan | [build-the-bridge.md](../../plans/build-the-bridge.md), §4 D3, D11 |
| Depends on | B1, S2 |
| ADRs | None |
| Branch | `test/b3-template-oracle` |
| PR title | `test(templates): pin upstream chat templates and add the jinja oracle` |
| Size | M |
| PR | — |

## Goal

Each handler's prompt must match what the model was trained on. This todo pins the official chat templates and `mlc-chat-config.json` files of the first families. It also adds a test helper that renders a conversation with `@huggingface/jinja` and compares the result, character for character, with the prompt the bridge will send through WebLLM on the path S2 chose.

## Context

- S2 decides between the chat path (WebLLM wraps each message with its `conv_template`) and the raw-prompt path (the bridge renders the whole template). This todo builds the comparison for the chosen path only, so the handlers are not written twice.
- buildanagent's `apps/manual/spikes/tool-calling/native-cases.ts`, `webllm-conversation.ts` and `apps/manual/test/native-formats.test.ts` already do this for four models on the chat path (80 tests). Copy them under the MIT option.
- Plan D11: upstream files stay Apache-2.0 with notices.

## Scope

**In scope:**

- `test/fixtures/upstream/<model>/` for Qwen3 1.7B, Qwen3 4B, Qwen2.5 3B, SmolLM3 3B and Hermes-3-Llama-3.2-3B (0.1), and Qwen3.5 2B, MiniCPM5 2B, Ministral 3 3B, LFM2.5 1.2B (0.2 handlers, pinned now so B6 and B7 can start): `chat_template.jinja` (or `tokenizer_config.json`) and `mlc-chat-config.json`, each at a recorded revision.
- `test/fixtures/upstream/pins.json`: repo, revision, file, SHA-256 for each file; a test fails when a file's hash differs.
- `LICENSE-APACHE` at the repo root and `THIRD-PARTY-NOTICES.md` listing each fixture.
- On the chat path: `src/testing/webllm-prompt.ts`, the port of WebLLM 0.2.89's chat prompt path. On the raw path: a helper that checks the rendered prompt's token ids against the model's tokenizer, using S2's method.
- `test/helpers/oracle.ts`: `renderOfficial(model, messages, tools, options)` and `renderAsSent(model, engineInput)`.

**Out of scope** (name the todo that covers it):

- The handlers that produce the prompts (B4, B5a): this todo adds the helper and a smoke test with a hand-written prompt for Qwen3.

## Target files

| File | Change |
|---|---|
| `test/fixtures/upstream/**` | (new) pinned templates and configs |
| `test/fixtures/upstream/pins.json` | (new) |
| `LICENSE-APACHE, THIRD-PARTY-NOTICES.md` | (new) |
| `src/testing/webllm-prompt.ts` | (new, chat path only) port of WebLLM's prompt path |
| `test/helpers/oracle.ts` | (new) |
| `test/oracle.test.ts` | (new) hash checks and a Qwen3 smoke test |
| `package.json` | add `@huggingface/jinja` as a dev dependency |

## Steps

- [ ] Read S2's report and note the chosen path in the PR description.
- [ ] Fetch each file at a fixed revision; record revision and SHA-256 in `pins.json`. Hermes-3-Llama-3.2-3B is under the Llama licence; the owner included community-licensed models on 2026-12-06, so pin it and record its licence in `pins.json`.
- [ ] Build the comparison for the chosen path.
- [ ] Write the hash test and one Qwen3 smoke test.
- [ ] Write the notices.

## Edge cases (must be covered)

| Input | Expected |
|---|---|
| A fixture edited by hand | hash test fails and names the file |
| Template that raises on a `tool` role | oracle surfaces the template's error, not a crash |
| SmolLM3's newline count differs from WebLLM's wrapping (chat path) | test records the known difference with a comment naming it |

## Acceptance criteria

Every pinned model's hashes are checked, the oracle renders a tool-using conversation for each, and the Qwen3 smoke test passes on the chosen path.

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

Meta and Google repos are gated; this todo pins ungated mirrors and records the mirror and the original repo in `pins.json`.

## Definition of done

- [ ] Claimed: first commit moved this file `ready/` -> `ongoing/`
- [ ] Follows the applicable guidelines
- [ ] `/code-review` run per `AGENTS.md`; findings and fixes in commit messages
- [ ] If code changed: `write-readable-code` readability review run; findings fixed or explained
- [ ] `/writing-review` run on any prose
- [ ] `make check` and `make test` green
- [ ] Moved `ongoing/` -> `done/` in the last work commit; plan updated; Implementation Record added
