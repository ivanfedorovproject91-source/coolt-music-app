import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

/**
 * Creates the one-per-release announcement and snapshots current subscribers.
 * Safe to call repeatedly: the unique (releaseId, kind) index makes it a no-op the second time.
 */
export async function enqueueAnnouncement(tx: Prisma.TransactionClient, releaseId: string): Promise<boolean> {
  const created = await tx.notificationJob.createManyAndReturn({ data: [{ releaseId }], skipDuplicates: true });
  const job = created[0];
  if (!job) return false;
  const users = await tx.user.findMany({ where: { notificationsEnabled: true, canMessage: true, isDemo: false }, select: { id: true } });
  if (users.length) await tx.notificationDelivery.createMany({ data: users.map((u) => ({ jobId: job.id, userId: u.id })), skipDuplicates: true });
  return true;
}

/** Flips every due SCHEDULED release to RELEASED. Idempotent and safe under concurrency. */
export async function publishDueReleases(now = new Date()) {
  return db.$transaction(async (tx) => {
    const due = await tx.release.updateManyAndReturn({
      where: { status: "SCHEDULED", releaseDate: { lte: now } },
      data: { status: "RELEASED", publishedAt: now },
      select: { id: true, notify: true, title: true },
    });
    for (const release of due) {
      if (release.notify) await enqueueAnnouncement(tx, release.id);
      await tx.auditLog.create({ data: { actor: "scheduler", action: "release.published", entity: "Release", entityId: release.id, meta: { title: release.title } } });
    }
    return due.map((r) => r.id);
  }, { timeout: 30_000 });
}
