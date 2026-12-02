# AGENTS.md

## Project context
- Read `docs/PROJECT_CONTEXT.md` before acting. Repository evidence overrides it when they disagree; fix the doc when edits are authorised.
- Keep `docs/PROJECT_CONTEXT.md` current after material progress. Never store secrets in it.

## Rules for this repo
- Verdict logic lives in `lib/replay.ts` and `lib/trust.ts` as pure functions. Change thresholds only with a test.
- The CMC key is read from `CMC_API_KEY` on the server only. It must never reach the client, a receipt, a log or a commit.
- Request assets by CMC id, never by symbol.
- Never label sample or derived data as live. The UI badge and receipt `mode` must match reality.
- Do not claim a test, build or live call succeeded unless it was run. Record what was run in PROJECT_CONTEXT.
- Commits must not be authored by, or co-authored with, an AI assistant.
- Do not deploy, push or submit without the owner's explicit say-so.
