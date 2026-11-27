import { z } from "zod";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { adminRoute, HttpError, json, readJson } from "@/server/http";
import { tick } from "@/server/tick";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("run") }),
  z.object({ action: z.literal("cancel"), jobId: z.string() }),
  z.object({ action: z.literal("retryFailed"), jobId: z.string() }),
]);

export const POST = adminRoute(async (request, admin) => {
  const body = schema.parse(await readJson(request));
  if (body.action === "run") return json(await tick());
  const job = await db.notificationJob.findUnique({ where: { id: body.jobId } });
  if (!job) throw new HttpError(404, "Рассылка не найдена");
  if (body.action === "cancel") {
    await db.$transaction([
      db.notificationJob.update({ where: { id: job.id }, data: { status: "CANCELLED", completedAt: new Date() } }),
      db.notificationDelivery.updateMany({ where: { jobId: job.id, status: "PENDING" }, data: { status: "SKIPPED", error: "cancelled by admin" } }),
    ]);
  } else {
    if (job.status === "CANCELLED") throw new HttpError(409, "Рассылка отменена");
    // Only definite failures are retried. UNKNOWN may already have been delivered.
    const { count } = await db.notificationDelivery.updateMany({ where: { jobId: job.id, status: "FAILED", user: { canMessage: true, notificationsEnabled: true } }, data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date() } });
    if (!count) throw new HttpError(409, "Нет сообщений, которые можно безопасно повторить");
    await db.notificationJob.update({ where: { id: job.id }, data: { status: "PENDING", completedAt: null } });
  }
  await audit(admin.email, `notification.${body.action}`, "NotificationJob", job.id);
  return json({ ok: true });
});
