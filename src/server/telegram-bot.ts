import "server-only";
import { env } from "./env";

export type BotResult = { ok: true } | { ok: false; code: number; description: string; retryAfter?: number };
export type BotCall = (method: string, payload: Record<string, unknown>) => Promise<BotResult>;

/** `code: 0` means the outcome is unknown (network failure or timeout). */
export const callBot: BotCall = async (method, payload) => {
  if (!env.botToken) return { ok: false, code: -1, description: "TELEGRAM_BOT_TOKEN is not set" };
  try {
    const response = await fetch(`https://api.telegram.org/bot${env.botToken}/${method}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json()) as { ok: boolean; error_code?: number; description?: string; parameters?: { retry_after?: number } };
    if (body.ok) return { ok: true };
    return { ok: false, code: body.error_code ?? response.status, description: body.description ?? "Bot API error", retryAfter: body.parameters?.retry_after };
  } catch (error) {
    // Never log the request URL: it contains the bot token.
    return { ok: false, code: 0, description: error instanceof Error ? error.name : "network error" };
  }
};

export const escapeHtml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** web_app buttons require HTTPS; without it Telegram rejects the whole message. */
export const webAppButton = (text: string, path = "") =>
  env.appUrl.startsWith("https://") ? { text, web_app: { url: `${env.appUrl}${path}` } } : null;
