# Chat streaming (2026-12-04)

- The browser sends `stream:true`. Existing clients without that flag retain the JSON API.
- Jev runs first. Unrelated/unavailable decisions return fixed JSON without starting answer generation.
- For related questions, the server requests Kimi Chat Completions with `stream:true`, reads SSE and sends NDJSON `start`, `delta`, `done` or `error` events.
- The client shows draft text immediately. Drafts are escaped plain text with no active links, HTML or Markdown; only the final link-validated response is rendered as Markdown and saved to session history.
- The shared context owns one request across desktop/mobile, preventing duplicate sends. Reset/unmount revoke request ownership and abort the reader, preventing late chunks from overwriting a new conversation.
- Server generation timeout:40s. Client whole-request timeout:90s. SSE comments, usage-only frames, fragmented UTF-8 and CRLF are supported. Reasoning and provider diagnostics are not relayed.
- A normal finish marker plus `[DONE]` are required. Mid-stream errors, truncated output, missing completion and disconnects discard the draft and show a fixed service error. No alternate model fallback.
- Answer limit64,000 characters, SSE frame limit262,144 characters. No full-answer buffering before delta delivery. Final validation still uses the current public-site URL allowlist.
- Streaming reduces waiting for a completed answer; it does not eliminate Jev or the model's time before its first output.

## Verification
Chat69 automated tests PASS; Next production build/typecheck PASS. Browser tests at1440/390 confirm visible text before completion, draft escaping/no links, no partial session history, shared state across screen sizes, single completion, follow-up history, reset cancellation, error/EOF/timeout cleanup and IME/duplicate locking. Existing19 UI checks and context-version persistence checks PASS. Independent server/client security review found no blocker.

Live deployment and first-text/completion timing: pending. Reproduce with `node scripts/live-chat-stream-check.js` in frontend (uses actual API).

Official protocol reference: https://openrouter.ai/docs/api_reference/streaming
