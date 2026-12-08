"use client";

import { createContext, useContext, useState, useEffect, useRef } from "react";
import type { ChatMessage } from "@/lib/types";
import { applyChatResponse, persistCurrentMessages, restoreCurrentMessages } from "@/lib/chat-history";
import { readChatResponse } from "@/lib/chat-response-stream";
import { resolveChatSession } from "@/lib/chat-session";

const INITIAL_MESSAGE: ChatMessage = {
  role: "assistant",
  content: "Hello! My name is Kangbeen Ko. Ask anything about me!",
};
const SERVICE_ERROR = "Sorry, I could not reach the chat service right now. Please try again.";
const REQUEST_TIMEOUT_MS = 90_000;

interface ChatContextValue {
  contextRevision: string;
  messages: ChatMessage[];
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  loading: boolean;
  draft: string;
  send: (text: string) => Promise<void>;
  chatOpen: boolean;
  setChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
  resetChat: () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children, contextRevision }: { children: React.ReactNode; contextRevision: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [restored, setRestored] = useState(false);
  const [effectiveRevision, setEffectiveRevision] = useState(contextRevision);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [chatOpen, setChatOpen] = useState(true);
  // This ref is also a synchronous lock shared by both desktop and mobile.
  const activeRequest = useRef<AbortController | null>(null);
  const routingSession = useRef<{ revision: string; id?: string }>({ revision: contextRevision });

  function updateRoutingSession(revision: string, reset = false) {
    let storage: Storage | undefined;
    try { storage = sessionStorage; } catch {}
    routingSession.current = { revision, id: resolveChatSession(storage, revision, { reset }) };
  }

  useEffect(() => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setLoading(false);
    setDraft("");
    setEffectiveRevision(contextRevision);
    updateRoutingSession(contextRevision, routingSession.current.revision !== contextRevision);
    try {
      const saved = restoreCurrentMessages(sessionStorage, contextRevision);
      setMessages(saved.length ? saved : [INITIAL_MESSAGE]);
    } catch {
      setMessages([INITIAL_MESSAGE]);
    }
    setRestored(true);
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [contextRevision]);

  useEffect(() => {
    if (!restored) return;
    try {
      persistCurrentMessages(sessionStorage, effectiveRevision, messages);
    } catch {}
  }, [messages, restored, effectiveRevision]);

  function acceptResponse(question: string, response: unknown, responseRevision: unknown, pendingMessages: ChatMessage[]) {
    const next = applyChatResponse(effectiveRevision, pendingMessages, question, response, responseRevision, INITIAL_MESSAGE);
    if (next.revision !== routingSession.current.revision) updateRoutingSession(next.revision, true);
    setEffectiveRevision(next.revision);
    setMessages(next.messages);
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || activeRequest.current || !restored) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const ownsRequest = () => activeRequest.current === controller;
    const pendingMessages: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(pendingMessages);
    setInput("");
    setDraft("");
    setLoading(true);
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson, application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: question,
          contextRevision: routingSession.current.revision,
          sessionId: routingSession.current.id,
          stream: true,
          history: messages.slice(1).map(({ role, content }) => ({ role, content })),
        }),
      });
      const result = await readChatResponse(response, (text) => {
        if (ownsRequest() && !controller.signal.aborted) setDraft((current) => current + text);
      }, controller.signal);
      if (ownsRequest() && !controller.signal.aborted) {
        acceptResponse(question, result.response, result.context_revision, pendingMessages);
      }
    } catch {
      // Reset/unmount revoke ownership; timeouts still own the request and show an error.
      if (ownsRequest()) {
        setMessages([...pendingMessages, { role: "assistant", content: SERVICE_ERROR }]);
      }
    } finally {
      clearTimeout(timeout);
      if (ownsRequest()) {
        activeRequest.current = null;
        setDraft("");
        setLoading(false);
      }
    }
  }

  function resetChat() {
    updateRoutingSession(routingSession.current.revision, true);
    activeRequest.current?.abort();
    activeRequest.current = null;
    setMessages([INITIAL_MESSAGE]);
    setInput("");
    setDraft("");
    setLoading(false);
  }

  return (
    <ChatContext.Provider value={{
      contextRevision: effectiveRevision, messages, input, setInput, loading, draft,
      send, chatOpen, setChatOpen, resetChat,
    }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChatContext() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChatContext must be used within ChatProvider");
  return ctx;
}
