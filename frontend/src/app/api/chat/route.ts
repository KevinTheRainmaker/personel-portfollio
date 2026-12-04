import { NextRequest, NextResponse } from "next/server";
import { Langfuse } from "langfuse";
import { buildSystemPrompt, validateResponseLinks } from "@/lib/chat-prompt";
import { portfolioContextRevision } from "@/lib/portfolio-context";
import { selectCurrentHistory } from "@/lib/chat-history";
import { boundChatHistory, decidePortfolioRelevance, fixedChatReply, MAX_MESSAGE_CHARS } from "@/lib/chat-relevance";

export const maxDuration = 60;
const CHAT_MODEL = "google/gemma-4-26b-a4b-it:free";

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

async function callOpenRouter(messages: { role: string; content: string }[]): Promise<string> {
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
    body: JSON.stringify({ model: CHAT_MODEL, messages, max_tokens: 1200 }),
  });
  if (!res.ok) throw new Error("chat_unavailable");
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (data?.error || typeof content !== "string" || !content.trim()) throw new Error("chat_invalid_response");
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

  const messages = [{ role: "system", content: buildSystemPrompt() }, ...history, { role: "user", content: message }];
  // Observability is optional and must never break the chat or bypass the gate.
  let langfuse: Langfuse | null = null;
  try { langfuse = getLangfuse(); } catch { /* optional telemetry */ }
  const trace = observe(() => langfuse?.trace({ name: "portfolio-chat", input: { message, historyLength: history.length }, metadata: { relevance: decision } }));
  const generation = observe(() => trace?.generation({ name: "openrouter-completion", input: messages, model: CHAT_MODEL }));
  try {
    const response = validateResponseLinks(await callOpenRouter(messages));
    observe(() => generation?.end({ output: response }));
    observe(() => trace?.update({ output: { response, modelUsed: CHAT_MODEL } }));
    return NextResponse.json({ response, decision, generated: true, model_used: CHAT_MODEL, context_revision: portfolioContextRevision });
  } catch {
    observe(() => generation?.end({ output: null, level: "ERROR", statusMessage: "chat_unavailable" }));
    return NextResponse.json({ error: "Chat service unavailable" }, { status: 503 });
  } finally {
    // Never expose upstream error bodies, credentials, or telemetry errors to clients.
    await flushTelemetry(langfuse);
  }
}
