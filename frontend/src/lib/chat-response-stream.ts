export interface ChatResponse {
  response: string;
  context_revision?: string;
}

/** Deltas are preview text only. Only a validated terminal result can enter history. */
export async function readChatResponse(
  response: Response,
  onDelta: (text: string) => void,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  if (!response.ok) throw new Error("Chat request failed");
  if (!response.headers.get("content-type")?.toLowerCase().includes("application/x-ndjson")) {
    const result: unknown = await response.json();
    if (!result || typeof result !== "object" || typeof (result as ChatResponse).response !== "string") {
      throw new Error("Invalid chat response");
    }
    if (signal?.aborted) throw new Error("Chat request cancelled");
    return result as ChatResponse;
  }
  if (!response.body) throw new Error("Missing chat stream");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let buffer = "";
  let revision: string | undefined;
  let draftLength = 0;
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener("abort", abort, { once: true });
  function consume(line: string): ChatResponse | undefined {
    if (!line.trim()) return;
    const event: unknown = JSON.parse(line);
    if (!event || typeof event !== "object") throw new Error("Invalid chat event");
    const data = event as Record<string, unknown>;
    if (data.type === "error") throw new Error("Chat stream failed");
    if (data.type === "start") {
      if (revision !== undefined || typeof data.context_revision !== "string" || !data.context_revision) {
        throw new Error("Invalid chat start");
      }
      revision = data.context_revision;
    } else if (data.type === "delta") {
      if (revision === undefined || typeof data.text !== "string") throw new Error("Invalid chat delta");
      draftLength += data.text.length;
      if (draftLength > 200_000) throw new Error("Chat preview too large");
      onDelta(data.text);
    } else if (data.type === "done") {
      if (revision === undefined || data.context_revision !== revision ||
          typeof data.response !== "string" || !data.response.trim() ||
          data.decision !== "related" || data.generated !== true ||
          typeof data.model_used !== "string") throw new Error("Invalid chat completion");
      return { response: data.response, context_revision: revision };
    } else {
      throw new Error("Unknown chat event");
    }
  }
  try {
    while (true) {
      if (signal?.aborted) throw new Error("Chat request cancelled");
      const { value, done } = await reader.read();
      if (signal?.aborted) throw new Error("Chat request cancelled");
      buffer += decoder.decode(value, { stream: !done });
      if (buffer.length > 400_000) throw new Error("Chat event too large");
      let newline;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const result = consume(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (result) return result;
      }
      if (done) {
        const result = buffer.trim() ? consume(buffer) : undefined;
        if (result) return result;
        throw new Error("Chat stream ended without completion");
      }
    }
  } finally {
    signal?.removeEventListener("abort", abort);
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

