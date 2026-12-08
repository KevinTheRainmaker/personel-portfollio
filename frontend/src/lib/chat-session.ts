export const CHAT_ROUTING_SESSION_PREFIX = "chat-routing-session:";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type SessionStorage = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;

/** Random per-conversation routing only; never an identity or authorization credential. */
export function resolveChatSession(
  storage: SessionStorage | undefined,
  revision: string,
  { reset = false, randomUUID = () => crypto.randomUUID() }: {
    reset?: boolean;
    randomUUID?: () => string;
  } = {},
): string | undefined {
  const currentKey = CHAT_ROUTING_SESSION_PREFIX + revision;
  try {
    if (storage) {
      for (let i = storage.length - 1; i >= 0; i--) {
        const key = storage.key(i);
        if (key?.startsWith(CHAT_ROUTING_SESSION_PREFIX) && key !== currentKey) storage.removeItem(key);
      }
      if (!reset) {
        const saved = storage.getItem(currentKey);
        if (saved && UUID_V4.test(saved)) return saved;
      }
      // Remove malformed or reset IDs even if creating their replacement fails.
      storage.removeItem(currentKey);
    }
  } catch {
    // Blocked storage must not block chat; keep a new ID in memory when possible.
  }

  let id: string;
  try {
    id = randomUUID();
    if (typeof id !== "string" || !UUID_V4.test(id)) return undefined;
  } catch {
    return undefined;
  }
  try { storage?.setItem(currentKey, id); } catch {}
  return id;
}

