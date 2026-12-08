import { createChatMetrics, type ChatMetrics } from "./chat-metrics";

type Message = { role: string; content: string };
type Options = {
  apiKey: string;
  model: string;
  contextRevision: string;
  signal?: AbortSignal;
  sessionId?: string;
  validateLinks: (text: string) => string;
  onComplete?: (text: string, metrics: ChatMetrics) => Promise<void>;
  onError?: () => Promise<void>;
};

/** Forward only public answer deltas, never reasoning, provider diagnostics or credentials. */
export function createChatStream(messages: Message[], options: Options): Response {
  const metrics = createChatMetrics();
  const abort = new AbortController();
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let closed = false;
  const cancel = () => abort.abort();
  if (options.signal?.aborted) cancel();
  options.signal?.addEventListener("abort", cancel, { once: true });
  const timeout = setTimeout(cancel, 40000);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const emit = (event: object) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(JSON.stringify(event) + "\n")); }
        catch { closed = true; cancel(); }
      };
      void (async () => {
        try {
          if (abort.signal.aborted) throw new Error("aborted");
          emit({ type: "start", context_revision: options.contextRevision });
          if (!options.apiKey) throw new Error("missing_key");
          const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST", signal: abort.signal,
            headers: {
              Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json",
              "HTTP-Referer": "https://portfolio.kangbeen.my", "X-Title": "Kangbeen Ko Portfolio",
            },
            body: JSON.stringify({ model: options.model, messages, max_tokens: 1200, provider: { sort: "latency" }, stream: true, ...(options.sessionId ? { session_id: options.sessionId } : {}) }),
          });
          if (!upstream.ok || !upstream.body) throw new Error("upstream_failed");
          reader = upstream.body.getReader();
          const decoder = new TextDecoder("utf-8", { fatal: true });
          let buffer = "", dataLines: string[] = [], answer = "", finish: string | undefined;
          let done = false, dataLength = 0;
          const dispatch = () => {
            if (!dataLines.length) return;
            const data = dataLines.join("\n"); dataLines = []; dataLength = 0;
            if (data === "[DONE]") { done = true; return; }
            const frame = JSON.parse(data);
            if (!frame || typeof frame !== "object" || frame.error) throw new Error("stream_failed");
            if (!Array.isArray(frame.choices)) throw new Error("invalid_frame");
            metrics.observeFrame(frame);
            const choice = frame.choices.find((item: { index?: number }) => item?.index === 0) ?? frame.choices[0];
            if (!choice) return; // Usage-only frame.
            if (choice.finish_reason != null) {
              if (choice.finish_reason !== "stop") throw new Error("incomplete_answer");
              finish = choice.finish_reason;
            }
            const text = choice.delta?.content;
            if (text != null && typeof text !== "string") throw new Error("invalid_delta");
            if (text) {
              answer += text;
              if (answer.length > 64000) throw new Error("answer_too_large");
              metrics.markContent();
              emit({ type: "delta", text });
            }
          };
          while (!done) {
            const part = await reader.read();
            if (part.done) break;
            buffer += decoder.decode(part.value, { stream: true });
            if (buffer.length > 262144) throw new Error("frame_too_large");
            let newline: number;
            while (!done && (newline = buffer.indexOf("\n")) >= 0) {
              const line = buffer.slice(0, newline).replace(/\r$/, "");
              buffer = buffer.slice(newline + 1);
              if (!line) dispatch();
              else if (line.startsWith("data:")) {
                const value = line.slice(5).replace(/^ /, "");
                dataLength += value.length + 1;
                if (dataLength > 262144) throw new Error("frame_too_large");
                dataLines.push(value);
              }
              // SSE comments and other fields carry no answer content.
            }
          }
          if (abort.signal.aborted || !done || finish !== "stop" || !answer.trim()) throw new Error("incomplete_stream");
          const response = options.validateLinks(answer);
          const measured = metrics.snapshot();
          emit({ type: "done", response, metrics: measured, context_revision: options.contextRevision,
            decision: "related", generated: true, model_used: options.model });
          try { await options.onComplete?.(response, measured); } catch { /* optional telemetry */ }
        } catch {
          emit({ type: "error", error_code: "chat_stream_interrupted" });
          try { await options.onError?.(); } catch { /* optional telemetry */ }
        } finally {
          clearTimeout(timeout);
          options.signal?.removeEventListener("abort", cancel);
          cancel();
          try { await reader?.cancel(); } catch { /* already closed */ }
          if (!closed) { closed = true; controller.close(); }
        }
      })();
    },
    cancel() {
      closed = true;
      clearTimeout(timeout);
      options.signal?.removeEventListener("abort", cancel);
      cancel();
      void reader?.cancel().catch(() => undefined);
    },
  });
  return new Response(stream, { headers: {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache, no-store, no-transform",
    "X-Accel-Buffering": "no",
  } });
}
