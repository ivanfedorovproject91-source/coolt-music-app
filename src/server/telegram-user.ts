import "server-only";
import { db } from "./db";
import { env } from "./env";
import { HttpError } from "./http";
import { rateLimit } from "./rate-limit";
import { verifyInitData } from "./telegram-init-data";

const DEMO_TELEGRAM_ID = 1n;

/** Authenticates a Mini App request from `Authorization: tma <initData>`. */
export async function requireTelegramUser(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const initData = header.startsWith("tma ") ? header.slice(4) : "";
  let profile: { telegramId: bigint; username?: string; firstName?: string; languageCode?: string; allowsWrite?: boolean; isDemo: boolean };

  if (initData) {
    const user = verifyInitData(initData, env.botToken);
    if (!user) throw new HttpError(401, "Telegram session is invalid or expired. Reopen the app from Telegram.");
    profile = { telegramId: BigInt(user.id), username: user.username, firstName: user.first_name, languageCode: user.language_code, allowsWrite: user.allows_write_to_pm, isDemo: false };
  } else if (env.demoMode && header === "demo") {
    profile = { telegramId: DEMO_TELEGRAM_ID, username: "demo_listener", firstName: "Demo", isDemo: true };
  } else {
    throw new HttpError(401, "Open this app from Telegram.");
  }

  const limit = await rateLimit(`tg:${profile.telegramId}`, 60, 60);
  if (!limit.ok) throw new HttpError(429, "Too many requests. Try again shortly.", { "Retry-After": String(limit.retryAfter) });

  const data = { username: profile.username ?? null, firstName: profile.firstName ?? null, languageCode: profile.languageCode ?? null };
  return db.user.upsert({
    where: { telegramId: profile.telegramId },
    create: { telegramId: profile.telegramId, ...data, canMessage: !!profile.allowsWrite, isDemo: profile.isDemo },
    // Telegram only omits the flag or sends true; never downgrade from initData.
    update: { ...data, ...(profile.allowsWrite ? { canMessage: true } : {}) },
  });
}
