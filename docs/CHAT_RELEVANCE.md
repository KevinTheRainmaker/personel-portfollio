# Portfolio relevance gate

## Runtime contract
- Server-only `OPENROUTER_API_KEY` is reused for Jev and answer generation. No new credential or client-side key.
- Official Jev Decisions endpoint: `https://openrouter.ai/api/alpha/decisions`; model `typesafe/jev-1.13`.
- A typed `noul` probability >= 0.8 permits generation. Missing/invalid values, HTTP errors and timeout fail closed. The threshold is an application policy, not a guarantee of accuracy.
- Jev receives only the current public-site projection, the current message and the same-revision recent conversation (up to 12 messages / 16,000 characters). A message is at most 4,000 characters. History resolves references; it does not establish portfolio facts or permission for a new unrelated topic.
- `unrelated`: HTTP200 fixed Korean/English refusal, `generated:false`, `model_used:null`. No chat/completions request.
- `unavailable`: HTTP200 distinct fixed retry notice, `generated:false`, `model_used:null`. No chat/completions request, no fail-open fallback.
- `related`: answer generated only by `google/gemma-4-26b-a4b-it:free`. No paid/alternate model fallback. Generation failure returns a safe HTTP503.
- Jev timeout 12s; generation timeout 40s; optional telemetry flush bound 1.5s; server maximum duration 60s.
- Unpublished source records and standalone RCC documents remain outside the evidence and allowed answer links.

## Verification (2026-12-04)
Local: Chat39 + Publications10 tests pass; production build/typecheck pass. Mocked browser checks at 1440/390 verify fixed refusal, service unavailable notice, history retention and recovery on a subsequent related question. Existing 19 UI checks pass. Mocked API tests assert zero answer-generation calls on rejection/unavailability, safe malformed/error handling, actual Jev request shape, same-revision history, input bounds, Gemma-only routing and telemetry failure isolation.

Live Jev semantic checks and production deployment: pending. An API classifier is probabilistic; tests cannot prove every future adversarial input is blocked. Rejected inputs still make a paid Jev decision request, but not an answer-generation request.

## Official references
- https://openrouter.ai/docs/guides/community/typesafe-sdk
- https://openrouter.ai/docs/guides/community/jev-tutorial
- https://openrouter.ai/docs/api/api-reference/alphadecisions/submit-a-decisions-request
- https://openrouter.ai/google/gemma-4-26b-a4b-it:free
