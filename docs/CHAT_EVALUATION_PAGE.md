# GPT-6 Luna and the public evaluation page

Release: `f0715d6`, selected by the user on 2026-12-08.

The answer model is `openai/gpt-6-luna` for both JSON and streaming responses. Jev, public evidence, conversation revision handling, fixed refusal behavior, output limits and latency-prioritized routing are unchanged. Historical Kimi results are preserved as Kimi observations.

The English report is published at `/chat/evaluation`. It has seven sections: current configuration, safeguards, verification ledger, streaming, cache experiments, six-model comparison, and methods/limitations. Tables use the versioned numeric measurement files. The failed cache-only experiment and model-specific quality problems remain visible. The report does not ingest raw answers, credentials or private manuscript content. It remains outside the portfolio biography/research evidence used by the chat.

Desktop and mobile chat expose a small, muted 11px **Model & test notes** link below the input. The link has a padded focusable target and visible keyboard focus. Mobile navigation closes the chat sheet; the destination uses a standalone layout with a return link, no additional primary-navigation item and no chat provider.

## Local verification

- 99 automated chat tests passed, including current-model routing and report/evidence separation.
- Production build and type checks passed.
- Link tests passed at 1440px and 390px: placement, typography, touch padding, focus, Enter navigation and mobile-sheet dismissal.
- Page tests passed at 1440px, 768px, 390px and 320px: English text, no horizontal overflow, seven sections, anchor navigation, canonical and noindex metadata.
- Screenshots reviewed for desktop chat, desktop results table and mobile model cards.
- Existing stream/context browser regressions passed: drafts, cancellation, history, stale storage, context revision and anonymous routing sessions.
- Independent security and numerical review found no blocking issue. The 4,000-character limit wording was clarified to mean the current message, not the entire HTTP body.

## Production verification

Vercel reported success for f0715d6. The public page and footer entry points passed the same browser checks on the production domain. All 18 real production cases passed: 8 relevance/follow-up cases, 8 light-interaction/mixed-request cases and 2 stream/refusal cases. The contextual follow-up returned the grounded October publication month.

The live stream reported both configured and actual model `openai/gpt-6-luna`, provider Google, 139 deltas, first text at 1,570ms and completed response at 2,126ms. This is one request, not a median or SLA. [Sanitized evidence](measurements/luna-production-verification.json) retains numeric results and response hashes but no answer text.

The public verification ledger now records this deployment separately from the earlier six-model experiment. The latest report-only update retains the same tested runtime model and policy.
