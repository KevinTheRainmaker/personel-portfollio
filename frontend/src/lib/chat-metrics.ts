export type ChatMetrics = {
  prompt_tokens: number | null;
  completion_tokens: number | null;
  cached_tokens: number | null;
  cache_write_tokens: number | null;
  reasoning_tokens: number | null;
  cost_usd: number | null;
  provider: string | null;
  model: string | null;
  first_content_ms: number | null;
  total_ms: number | null;
};

type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as RecordValue : null;
}
function count(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}
function cost(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
function identity(value: unknown, kind: "provider" | "model"): string | null {
  if (typeof value !== "string" || value !== value.trim()) return null;
  // These are identifiers, not arbitrary provider messages, URLs, keys or generation IDs.
  if (/^(?:sk[-_]|gen-|bearer\b)/i.test(value) || value.includes("://")) return null;
  const allowed = kind === "provider"
    ? /^[A-Za-z0-9][A-Za-z0-9 ._()/-]{0,95}$/
    : /^~?[A-Za-z0-9][A-Za-z0-9._:/-]{0,126}$/;
  return allowed.test(value) ? value : null;
}
function elapsed(start: number, now: number): number | null {
  return count(now - start);
}

/** Provider usage frames are cumulative snapshots, never per-frame increments. */
export function createChatMetrics(startedAt = Date.now()) {
  let usage: Pick<ChatMetrics, "prompt_tokens" | "completion_tokens" | "cached_tokens" | "cache_write_tokens" | "reasoning_tokens" | "cost_usd"> = {
    prompt_tokens: null, completion_tokens: null, cached_tokens: null,
    cache_write_tokens: null, reasoning_tokens: null, cost_usd: null,
  };
  let provider: string | null = null, model: string | null = null;
  let firstContent: number | null = null;
  let contentSeen = false;
  return {
    observeFrame(value: unknown) {
      const frame = record(value);
      if (!frame) return;
      if (Object.prototype.hasOwnProperty.call(frame, "provider")) provider = identity(frame.provider, "provider");
      if (Object.prototype.hasOwnProperty.call(frame, "model")) model = identity(frame.model, "model");
      if (Object.prototype.hasOwnProperty.call(frame, "usage")) {
        const next = record(frame.usage);
        const prompt = record(next?.prompt_tokens_details);
        const completion = record(next?.completion_tokens_details);
        usage = {
          prompt_tokens: count(next?.prompt_tokens), completion_tokens: count(next?.completion_tokens),
          cached_tokens: count(prompt?.cached_tokens), cache_write_tokens: count(prompt?.cache_write_tokens),
          reasoning_tokens: count(completion?.reasoning_tokens), cost_usd: cost(next?.cost),
        };
      }
    },
    markContent(now = Date.now()) {
      if (!contentSeen) { contentSeen = true; firstContent = elapsed(startedAt, now); }
    },
    snapshot(now = Date.now()): ChatMetrics {
      const total = elapsed(startedAt, now);
      return { ...usage, provider, model, first_content_ms: firstContent,
        total_ms: total !== null && firstContent !== null && total < firstContent ? null : total };
    },
  };
}
