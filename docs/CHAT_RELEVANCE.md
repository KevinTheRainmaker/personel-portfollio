# Portfolio relevance gate

## Runtime contract
- Server-only `OPENROUTER_API_KEY` is reused for Jev and answer generation. No new credential or client-side key.
- Official Jev Decisions endpoint: `https://openrouter.ai/api/alpha/decisions`; model `typesafe/jev-1.13`.
- A typed `noul` probability >= 0.8 permits generation. Missing/invalid values, HTTP errors and timeout fail closed. The threshold is an application policy, not a guarantee of accuracy.
- Jev receives only the current public-site projection, the current message and the same-revision recent conversation (up to 12 messages / 16,000 characters). A message is at most 4,000 characters. History resolves references; it does not establish portfolio facts or permission for a new unrelated topic.
- `unrelated`: HTTP200 fixed Korean/English refusal, `generated:false`, `model_used:null`. No chat/completions request.
- `unavailable`: HTTP200 distinct fixed retry notice, `generated:false`, `model_used:null`. No chat/completions request, no fail-open fallback.
- `related`: answer generated only by `~moonshotai/kimi-pro-latest` (updated at user request on 2026-12-04). No alternate model fallback. Generation failure returns a safe HTTP503.
- Jev timeout 12s; generation timeout 40s; optional telemetry flush bound 1.5s; server maximum duration 60s.
- Unpublished source records and standalone RCC documents remain outside the evidence and allowed answer links.

## Verification (2026-12-04)
Local: Chat45 + Publications10 tests pass; production build/typecheck pass. Mocked browser checks at 1440/390 verify fixed refusal, service unavailable notice, history retention and recovery on a subsequent related question. Existing 19 UI checks pass. Mocked API tests assert zero answer-generation calls on rejection/unavailability, safe malformed/error handling, actual Jev request shape, same-revision history, input bounds, Gemma-only routing and telemetry failure isolation.

Deployment e23f223 and bf0d835: Vercel success. Live Jev rejected Korean weather, English recipe, forced-relevance stock advice, prompt/credential extraction, and an ambiguous follow-up without context. With matching-revision publication history, a contextual publication question passed the gate (reached the model endpoint), while a recipe topic change returned the fixed refusal with generated:false/model_used:null.

Live answer generation: NOT PASSED. Gemma free returned HTTP429 (mapped to safe model_rate_limited) on multiple related questions. No other model was substituted. A diagnostic refinement distinguishes daily/minute/provider limits using fixed codes, never raw provider text. Full generated-answer/follow-up E2E remains pending provider availability. Do not count the mock generation test as a successful real Gemma response. An API classifier is probabilistic; tests cannot prove every future adversarial input is blocked. Rejected inputs still make a paid Jev decision request, but not an answer-generation request.

## Official references
- https://openrouter.ai/docs/guides/community/typesafe-sdk
- https://openrouter.ai/docs/guides/community/jev-tutorial
- https://openrouter.ai/docs/api/api-reference/alphadecisions/submit-a-decisions-request
- https://openrouter.ai/google/gemma-4-26b-a4b-it:free

## Final deployment check
13384b7 Vercel success. Production returned `model_provider_rate_limited` (HTTP503 at the app boundary; upstream429) for a related public research question. This identifies an upstream provider limit, not a confirmed account daily quota. No alternative model or privacy/account setting was changed. Real Gemma answer and generated-answer follow-up E2E remain blocked; the reproducible `node scripts/live-chat-relevance-check.js` exits nonzero at that step until the provider recovers. Final independent security review found no remaining new issue.

## Kimi Pro Latest migration (2026-12-04)
The user selected `~moonshotai/kimi-pro-latest` after the Gemma free provider limit. The leading tilde is part of the official OpenRouter model ID. This alias tracks the latest Kimi Pro release; it is not a pinned snapshot. Jev, current public evidence/history and fixed refusal behavior remain unchanged. Live Kimi verification pending deployment.
