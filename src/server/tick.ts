import "server-only";
import { db } from "./db";
import { processNotifications } from "./notifications";
import { publishDueReleases } from "./publish";

export async function tick() {
  const published = await publishDueReleases();
  const notifications = await processNotifications();
  await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 86_400_000) } } });
  await db.setting.upsert({ where: { key: "lastTick" }, create: { key: "lastTick", value: new Date().toISOString() }, update: { value: new Date().toISOString() } });
  return { published: published.length, notifications };
}
