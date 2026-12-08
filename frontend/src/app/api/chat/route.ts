import { selectExperimentModel } from "@/lib/chat-model-experiment";
import { NextRequest, NextResponse } from "next/server";
import { Langfuse } from "langfuse";
import { createChatStream } from "@/lib/chat-stream";
import { buildSystemPrompt, buildRequestTimePrompt, validateResponseLinks } from "@/lib/chat-prompt";
import { portfolioContextRevision } from "@/lib/portfolio-context";
import { selectCurrentHistory } from "@/lib/chat-history";
import { boundChatHistory, decidePortfolioRelevance, fixedChatReply, MAX_MESSAGE_CHARS } from "@/lib/chat-relevance";

export const maxDuration = 60;
const CHAT_MODEL = "~moonshotai/kimi-pro-latest";

function getLangfuse(): Langfuse | null {
  const publicKey = process.env.LANGFUSE_PUBLIC_KEY;
  const secretKey = process.env.LANGFUSE_SECRET_KEY;
  if (!publicKey || !secretKey) return null;
  return new Langfuse({ publicKey, secretKey, baseUrl: process.env.LANGFUSE_BASE_URL ?? "https://cloud.langfuse.com" });
}

function observe<T>(operation: () => T): T | undefined {
  try { return operation(); } catch { return undefined; }
}

async function flushTelemetry(langfuse: Langfuse | null): Promise<void> {
  if (!langfuse) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      langfuse.flushAsync().catch(() => undefined),
      new Promise<void>(resolve => { timer = setTimeout(resolve, 1500); }),
    ]);
  } catch { /* optional telemetry */ }
  finally { if (timer !== undefined) clearTimeout(timer); }
}

class ChatServiceError extends Error {
  constructor(readonly code: string) { super(code); }
}

// Only predefined diagnostics cross the HTTP boundary; provider text stays private.
function upstreamFailure(status: number, data: unknown): ChatServiceError {
  const error = data && typeof data === "object" ? (data as {error?: {message?: unknown}}).error : undefined;
  const message = typeof error?.message === "string" ? error.message.toLowerCase() : "";
  if (/data policy|privacy|data collection/.test(message)) return new ChatServiceError("model_data_policy");
  if (status === 429) {
    if (/per.day|daily|daily.limit/.test(message)) return new ChatServiceError("model_daily_limit");
    if (/per.minute|per.min|minute.limit/.test(message)) return new ChatServiceError("model_minute_limit");
    if (/upstream|temporarily|provider/.test(message)) return new ChatServiceError("model_provider_rate_limited");
    return new ChatServiceError("model_rate_limited");
  }
  if (status === 401 || status === 403) return new ChatServiceError("model_access_denied");
  if (status === 402) return new ChatServiceError("model_account_limit");
  if (status === 404) return new ChatServiceError("model_unavailable");
  if (status === 400) return new ChatServiceError("model_request_rejected");
  return new ChatServiceError("model_provider_error");
}

// Anonymous routing affinity only; never an identity, authorization or server-side history key.
function routingSessionId(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) return undefined;
  return `portfolio-v1-${portfolioContextRevision.slice(0, 12)}-${value.toLowerCase()}`;
}

async function callOpenRouter(messages: { role: string; content: string }[], sessionId?: string, model = CHAT_MODEL): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("chat_unavailable");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(40000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://portfolio.kangbeen.my",
      "X-Title": "Kangbeen Ko Portfolio",
    },
    body: JSON.stringify({ model, messages, max_tokens: 1200, provider: { sort: "latency" }, ...(sessionId ? { session_id: sessionId } : {}) }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw upstreamFailure(res.status, data);
  if (data?.error) throw upstreamFailure(typeof data.error.code === "number" ? data.error.code : 502, data);
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new ChatServiceError("model_empty_response");
  return content;
}

export async function POST(req: NextRequest) {
  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { message, history: suppliedHistory, contextRevision } = body;
  if (typeof message !== "string" || !message.trim() || message.length > MAX_MESSAGE_CHARS) {
    return NextResponse.json({ error: "message must contain 1–4000 characters" }, { status: 400 });
  }
  let chatModel = CHAT_MODEL;
  if (body.benchmarkModel !== undefined || req.headers?.get("x-chat-benchmark-token")) {
    const selected = selectExperimentModel(body.benchmarkModel, req.headers?.get("x-chat-benchmark-token"));
    if (!selected) return NextResponse.json({ error: "Experiment unavailable" }, { status: 403 });
    chatModel = selected;
  }
  const sessionId = routingSessionId(body.sessionId);
  const history = boundChatHistory(selectCurrentHistory(suppliedHistory, contextRevision, portfolioContextRevision));
  let decision: "related" | "unrelated" | "unavailable";
  try { decision = await decidePortfolioRelevance(message, history); }
  catch { decision = "unavailable"; }
  if (decision !== "related") {
    return NextResponse.json({
      response: fixedChatReply(decision, message), decision, generated: false,
      model_used: null, context_revision: portfolioContextRevision,
    });
  }

  const messages = [
    { role: "system", content: buildSystemPrompt() },
    { role: "system", content: buildRequestTimePrompt() },
    ...history,
    { role: "user", content: message },
  ];
  // Observability is optional and must never break the chat or bypass the gate.
  let langfuse: Langfuse | null = null;
  try { langfuse = getLangfuse(); } catch { /* optional telemetry */ }
  const trace = observe(() => langfuse?.trace({ name: "portfolio-chat", input: { message, historyLength: history.length }, metadata: { relevance: decision } }));
  const generation = observe(() => trace?.generation({ name: "openrouter-completion", input: messages, model: chatModel }));
  if (body.stream === true) {
    return createChatStream(messages, {
      apiKey: process.env.OPENROUTER_API_KEY ?? "", model: chatModel,
      contextRevision: portfolioContextRevision, signal: req.signal, sessionId,
      validateLinks: validateResponseLinks,
      onComplete: async (response, metrics) => {
        observe(() => generation?.end({ output: response, metadata: { cache: metrics } }));
        observe(() => trace?.update({ output: { response, modelUsed: chatModel } }));
        await flushTelemetry(langfuse);
      },
      onError: async () => {
        observe(() => generation?.end({ output: null, level: "ERROR", statusMessage: "chat_stream_interrupted" }));
        await flushTelemetry(langfuse);
      },
    });
  }
  try {
    const response = validateResponseLinks(await callOpenRouter(messages, sessionId, chatModel));
    observe(() => generation?.end({ output: response }));
    observe(() => trace?.update({ output: { response, modelUsed: chatModel } }));
    return NextResponse.json({ response, decision, generated: true, model_used: chatModel, context_revision: portfolioContextRevision });
  } catch (error) {
    const errorCode = error instanceof ChatServiceError ? error.code : "chat_unavailable";
    observe(() => generation?.end({ output: null, level: "ERROR", statusMessage: errorCode }));
    return NextResponse.json({ error: "Chat service unavailable", error_code: errorCode }, { status: 503 });
  } finally {
    // Never expose upstream error bodies, credentials, or telemetry errors to clients.
    await flushTelemetry(langfuse);
  }
}
