import "server-only";
import { db } from "./db";
import { callBot, escapeHtml, webAppButton, type BotCall } from "./telegram-bot";

const MAX_ATTEMPTS = 5;
const STALE_CLAIM_MINUTES = 10;

/**
 * Delivers queued announcements. Guarantee: at most one message per user per release.
 * A send whose outcome is unknown is marked UNKNOWN and never repeated automatically.
 */
export async function processNotifications({ batch = 100, send = callBot, delayMs = 50 }: { batch?: number; send?: BotCall; delayMs?: number } = {}) {
  const stats = { sent: 0, failed: 0, skipped: 0, retried: 0, unknown: 0 };
  await db.$executeRaw`
    UPDATE "NotificationDelivery" SET "status" = 'UNKNOWN', "error" = 'worker stopped while sending'
    WHERE "status" = 'SENDING' AND "claimedAt" < now() - make_interval(mins => ${STALE_CLAIM_MINUTES})`;

  for (let i = 0; i < batch; i++) {
    // Claim one row atomically; concurrent workers skip locked rows.
    const claimed = await db.$queryRaw<{ id: string }[]>`
      UPDATE "NotificationDelivery" SET "status" = 'SENDING', "claimedAt" = now(), "attempts" = "attempts" + 1
      WHERE "id" = (
        SELECT d."id" FROM "NotificationDelivery" d JOIN "NotificationJob" j ON j."id" = d."jobId"
        WHERE d."status" = 'PENDING' AND d."nextAttemptAt" <= now() AND j."status" IN ('PENDING', 'PROCESSING')
        ORDER BY d."nextAttemptAt" FOR UPDATE OF d SKIP LOCKED LIMIT 1)
      RETURNING "id"`;
    if (!claimed[0]) break;

    const delivery = await db.notificationDelivery.findUniqueOrThrow({
      where: { id: claimed[0].id },
      include: { user: true, job: { include: { release: { include: { artist: true } } } } },
    });
    const { user, job } = delivery;
    const release = job.release;
    const finish = (status: "SENT" | "FAILED" | "SKIPPED" | "UNKNOWN" | "PENDING", extra: { error?: string | null; sentAt?: Date; nextAttemptAt?: Date } = {}) =>
      db.notificationDelivery.update({ where: { id: delivery.id }, data: { status, ...extra } });

    if (!user.notificationsEnabled || !user.canMessage || user.isDemo || release.status !== "RELEASED") {
      await finish("SKIPPED"); stats.skipped++; continue;
    }

    const button = webAppButton("Open release", `/releases/${release.slug}`);
    const result = await send("sendMessage", {
      chat_id: user.telegramId.toString(),
      parse_mode: "HTML",
      text: `<b>${escapeHtml(release.artistCredit || release.artist.name)} — ${escapeHtml(release.title)}</b>\nOut now on COOLT.\n\nSend /unsubscribe to stop release alerts.`,
      ...(button ? { reply_markup: { inline_keyboard: [[button]] } } : {}),
    });

    if (result.ok) {
      await finish("SENT", { sentAt: new Date(), error: null }); stats.sent++;
    } else if (result.code === 429) {
      const wait = (result.retryAfter ?? 30) + 1;
      await finish("PENDING", { nextAttemptAt: new Date(Date.now() + wait * 1000), error: result.description });
      await db.notificationDelivery.update({ where: { id: delivery.id }, data: { attempts: { decrement: 1 } } });
      stats.retried++; break;
    } else if (result.code === 403) {
      await db.user.update({ where: { id: user.id }, data: { canMessage: false, notificationsEnabled: false } });
      await finish("FAILED", { error: result.description }); stats.failed++;
    } else if (result.code === 0 || result.code >= 500) {
      await finish("UNKNOWN", { error: result.description }); stats.unknown++;
    } else if (result.code === -1 && delivery.attempts < MAX_ATTEMPTS) {
      await finish("PENDING", { nextAttemptAt: new Date(Date.now() + 600_000), error: result.description }); stats.retried++; break;
    } else {
      await finish("FAILED", { error: result.description }); stats.failed++;
    }
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  }

  await db.$executeRaw`
    UPDATE "NotificationJob" j SET "status" = 'COMPLETED', "completedAt" = now()
    WHERE j."status" IN ('PENDING', 'PROCESSING')
      AND NOT EXISTS (SELECT 1 FROM "NotificationDelivery" d WHERE d."jobId" = j."id" AND d."status" IN ('PENDING', 'SENDING'))`;
  return stats;
}
