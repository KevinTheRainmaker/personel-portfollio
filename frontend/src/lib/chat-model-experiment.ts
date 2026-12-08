import { createHash, timingSafeEqual } from "node:crypto";

// Temporary, expiring measurement access. Never used for user identity or stored history.
export function createExperimentSelector(hash: string, expires: number, allowed: readonly string[]) {
  return (model: unknown, token: unknown, now = Date.now()): string | null => {
    if (!Number.isFinite(now) || now >= expires || typeof model !== "string" || !allowed.includes(model)
      || typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
    const actual = createHash("sha256").update(token).digest();
    const expected = Buffer.from(hash, "hex");
    return expected.length === actual.length && timingSafeEqual(expected, actual) ? model : null;
  };
}
export const selectExperimentModel = createExperimentSelector("7675784e8d7973416c35533a42043a17fafa475a594ab3936bf98eda535cb5a9", 1796719827927, ["~moonshotai/kimi-pro-latest", "minimax/minimax-m4", "anthropic/claude-haiku-5.5", "openai/gpt-6-luna", "google/gemini-3.1-flash-lite", "deepseek/deepseek-v4.1-flash-1017"]);
