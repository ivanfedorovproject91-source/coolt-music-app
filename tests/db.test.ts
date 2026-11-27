import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { releaseSchema } from "@/lib/validation";
import { deleteArtist, saveArtist, saveRelease, saveSite } from "@/server/admin-service";
import { handleUpdate } from "@/server/bot-update";
import { getPublicRelease, homeData, listPublicArtists, searchReleases } from "@/server/catalog";
import { db } from "@/server/db";
import { runImport } from "@/server/integrations/import";
import { processNotifications } from "@/server/notifications";
import { publishDueReleases } from "@/server/publish";
import { rateLimit } from "@/server/rate-limit";
import { DEFAULT_SITE } from "@/server/settings";
import type { BotCall, BotResult } from "@/server/telegram-bot";

const url = process.env.DATABASE_URL;
// These tests wipe tables, so they only run against a database whose name says it is for tests.
const enabled = !!url && new URL(url).pathname.endsWith("_test");

describe.skipIf(!enabled)("database behaviour", () => {
  beforeEach(async () => {
    await db.$executeRawUnsafe(`TRUNCATE "User","Artist","Genre","Release","NotificationJob","NotificationDelivery","Setting","IntegrationSettings","ImportJob","AuditLog","RateLimit" CASCADE`);
  });
  afterAll(() => db.$disconnect());

  const cover = "covers/00000000-0000-0000-0000-000000000000.webp";
  const preview = "previews/00000000-0000-0000-0000-000000000000.mp3";
  async function artist(name = "Test Artist") {
    return saveArtist({ name, photoKey: null, biography: "", style: "", socialLinks: [], featured: false }, "t");
  }
  const input = (artistId: string, extra: object = {}) => releaseSchema.parse({
    title: "Signal", artistId, timezone: "Europe/Warsaw", releaseLocal: "2030-01-04T10:00", status: "SCHEDULED", coverKey: cover,
    tracks: [{ title: "Secret Track", previewKey: preview, duration: 30 }], links: [{ platform: "BEATPORT", url: "https://www.beatport.com/release/x/1" }], ...extra,
  });
  const subscriber = (id: number, extra: object = {}) => db.user.create({ data: { telegramId: BigInt(id), notificationsEnabled: true, canMessage: true, ...extra } });
  const due = new Date("2030-01-04T09:00:00Z");
  const before = new Date("2030-01-04T08:59:59Z");
  const recorder = (result: BotResult = { ok: true }) => {
    const calls: Record<string, unknown>[] = [];
    const send: BotCall = async (_m, payload) => { calls.push(payload); return result; };
    return { calls, send };
  };

  it("hides drafts, and hides previews and links of upcoming releases", async () => {
    const a = await artist();
    await saveRelease(input(a.id), "t");
    await saveRelease(input(a.id, { title: "Hidden draft", status: "DRAFT" }), "t");
    const view = (await getPublicRelease("signal", before))!;
    expect(view.upcoming).toBe(true);
    expect(view.tracks[0]!.previewUrl).toBeNull();
    expect(view.links).toEqual([]);
    expect(await getPublicRelease("hidden-draft", due)).toBeNull();
    expect((await searchReleases({ q: "secret" }, before)).total).toBe(0);
    expect((await searchReleases({ q: "secret" }, due)).total).toBe(1);
    // Visibility follows the clock even before the scheduler has run.
    expect((await getPublicRelease("signal", due))!.tracks[0]!.previewUrl).toContain(preview);
  });

  it("filters and searches the catalogue", async () => {
    const a = await artist("Nordwind");
    const genre = await db.genre.create({ data: { name: "Techno", slug: "techno" } });
    await saveRelease(input(a.id, { genreId: genre.id }), "t");
    expect((await searchReleases({ q: "nordw", genre: "techno", year: 2030, tab: "upcoming" }, before)).total).toBe(1);
    expect((await searchReleases({ year: 2029 }, before)).total).toBe(0);
    expect((await searchReleases({ tab: "released" }, before)).total).toBe(0);
    expect((await searchReleases({ tab: "new" }, due)).total).toBe(1);
  });

  it("publishes exactly once, even when two schedulers race", async () => {
    const a = await artist();
    await subscriber(100);
    await saveRelease(input(a.id), "t");
    expect(await publishDueReleases(before)).toHaveLength(0);
    const results = await Promise.all([publishDueReleases(due), publishDueReleases(due), publishDueReleases(due)]);
    expect(results.flat()).toHaveLength(1);
    expect(await db.release.count({ where: { status: "RELEASED" } })).toBe(1);
    expect(await db.notificationJob.count()).toBe(1);
    expect(await db.notificationDelivery.count()).toBe(1);
  });

  it("sends once per subscriber under concurrent workers and never after re-publishing", async () => {
    const a = await artist();
    for (let i = 1; i <= 6; i++) await subscriber(i);
    await subscriber(50, { notificationsEnabled: false });
    await subscriber(51, { canMessage: false });
    const saved = await saveRelease(input(a.id), "t");
    await publishDueReleases(due);
    const { calls, send } = recorder();
    await Promise.all([processNotifications({ send, delayMs: 0 }), processNotifications({ send, delayMs: 0 })]);
    await processNotifications({ send, delayMs: 0 });
    expect(calls.map((c) => c.chat_id).sort()).toEqual(["1", "2", "3", "4", "5", "6"]);
    await saveRelease(input(a.id, { status: "DRAFT" }), "t", saved.id);
    await saveRelease(input(a.id, { status: "RELEASED", releaseLocal: "2020-01-01T10:00" }), "t", saved.id);
    await processNotifications({ send, delayMs: 0 });
    expect(calls).toHaveLength(6);
    expect((await db.notificationJob.findFirstOrThrow()).status).toBe("COMPLETED");
  });

  it("handles blocked users, rate limits and unknown outcomes safely", async () => {
    const a = await artist();
    await subscriber(1);
    await saveRelease(input(a.id), "t");
    await publishDueReleases(due);
    await processNotifications({ ...recorder({ ok: false, code: 429, description: "slow down", retryAfter: 60 }), delayMs: 0 });
    let delivery = await db.notificationDelivery.findFirstOrThrow();
    expect(delivery.status).toBe("PENDING");
    expect(delivery.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 50_000);
    await db.notificationDelivery.update({ where: { id: delivery.id }, data: { nextAttemptAt: new Date(0) } });
    await processNotifications({ ...recorder({ ok: false, code: 0, description: "timeout" }), delayMs: 0 });
    expect((await db.notificationDelivery.findFirstOrThrow()).status).toBe("UNKNOWN");
    const retry = recorder();
    await processNotifications({ send: retry.send, delayMs: 0 });
    expect(retry.calls).toHaveLength(0);
    await db.notificationDelivery.update({ where: { id: delivery.id }, data: { status: "PENDING", nextAttemptAt: new Date(0) } });
    await db.notificationJob.updateMany({ data: { status: "PENDING" } });
    await processNotifications({ ...recorder({ ok: false, code: 403, description: "blocked" }), delayMs: 0 });
    delivery = await db.notificationDelivery.findFirstOrThrow();
    expect(delivery.status).toBe("FAILED");
    expect((await db.user.findFirstOrThrow()).notificationsEnabled).toBe(false);
  });

  it("keeps a single featured release and protects artists that have releases", async () => {
    const a = await artist();
    await saveRelease(input(a.id, { featured: true }), "t");
    await saveRelease(input(a.id, { title: "Second", featured: true }), "t");
    expect((await db.release.findMany({ where: { featured: true } })).map((r) => r.title)).toEqual(["Second"]);
    expect((await homeData(before)).featured?.title).toBe("Second");
    expect(await listPublicArtists(before)).toHaveLength(1);
    await expect(deleteArtist(a.id, "t")).rejects.toThrow();
  });

  it("rejects a past date for Scheduled and a future date for Released", async () => {
    const a = await artist();
    await expect(saveRelease(input(a.id, { releaseLocal: "2020-01-01T10:00" }), "t")).rejects.toThrow();
    await expect(saveRelease(input(a.id, { status: "RELEASED" }), "t")).rejects.toThrow();
  });

  it("moves pending releases when the label timezone changes", async () => {
    const a = await artist();
    await saveRelease(input(a.id), "t");
    await saveSite({ ...DEFAULT_SITE, timezone: "UTC" }, "t", true);
    expect((await db.release.findFirstOrThrow()).releaseDate!.toISOString()).toBe("2030-01-04T10:00:00.000Z");
  });

  it("imports drafts, dry-runs without writing and skips duplicates", async () => {
    const content = "catalogNumber,title,artist,releaseDate,tracks,url_beatport\nT001,One,Someone,2030-02-01,A::Original Mix|B,https://www.beatport.com/release/one/1\nT001,Again,Someone,,,\nT002,Bad,Nobody,,,https://evil.example/x\n";
    const dry = await runImport({ format: "csv", content, commit: false, actor: "t" });
    expect(dry.summary).toMatchObject({ new: 1, duplicate: 1, error: 1 });
    expect(await db.artist.count()).toBe(0);
    const done = await runImport({ format: "csv", content, commit: true, actor: "t" });
    expect(done.summary.created).toBe(1);
    expect(await db.artist.count()).toBe(1);
    expect((await db.release.findFirstOrThrow({ include: { tracks: true } })).status).toBe("DRAFT");
    expect((await runImport({ format: "csv", content, commit: true, actor: "t" })).summary.created).toBe(0);
  });

  it("subscribes and unsubscribes through the bot", async () => {
    const { send } = recorder();
    const message = (text: string) => ({ message: { text, chat: { id: 7, type: "private" }, from: { id: 7 } } });
    await handleUpdate(message("/start"), send);
    expect((await db.user.findFirstOrThrow())).toMatchObject({ canMessage: true, notificationsEnabled: false });
    await handleUpdate(message("/subscribe"), send);
    expect((await db.user.findFirstOrThrow()).notificationsEnabled).toBe(true);
    await handleUpdate({ my_chat_member: { chat: { id: 7, type: "private" }, new_chat_member: { status: "kicked" } } }, send);
    expect((await db.user.findFirstOrThrow())).toMatchObject({ canMessage: false, notificationsEnabled: false });
  });

  it("rate limits atomically", async () => {
    const hits = await Promise.all(Array.from({ length: 8 }, () => rateLimit("k", 5, 60)));
    expect(hits.filter((h) => h.ok)).toHaveLength(5);
  });
});
