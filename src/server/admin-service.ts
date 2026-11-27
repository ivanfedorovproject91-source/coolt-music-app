import "server-only";
import { slugify } from "@/lib/slug";
import { zonedToUtc } from "@/lib/time";
import type { ArtistInput, ReleaseInput, SiteSettings } from "@/lib/validation";
import type { Platform, Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { HttpError } from "./http";
import { enqueueAnnouncement, publishDueReleases } from "./publish";
import { deleteObject } from "./storage";

async function freeSlug(base: string, taken: (slug: string) => Promise<boolean>) {
  const root = slugify(base) || "item";
  for (let i = 1; i < 100; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    if (!(await taken(candidate))) return candidate;
  }
  throw new HttpError(409, "Не удалось подобрать slug, задайте его вручную");
}

export async function saveRelease(input: ReleaseInput, actor: string, id?: string, now = new Date()) {
  const existing = id ? await db.release.findUnique({ where: { id } }) : null;
  if (id && !existing) throw new HttpError(404, "Релиз не найден");

  const releaseDate = input.releaseLocal ? zonedToUtc(input.releaseLocal, input.timezone) : null;
  if (input.status === "SCHEDULED" && releaseDate! <= now && existing?.status !== "SCHEDULED") {
    throw new HttpError(422, "Дата уже наступила. Выберите статус Released или будущую дату.");
  }
  if (input.status === "RELEASED" && releaseDate! > now) {
    throw new HttpError(422, "Дата релиза в будущем. Используйте статус Scheduled.");
  }
  const slug = input.slug ?? existing?.slug ?? (await freeSlug(input.title, async (s) => !!(await db.release.findUnique({ where: { slug: s } }))));
  const { tracks, links, ...fields } = input;
  const goesLive = input.status === "RELEASED" && existing?.status !== "RELEASED";
  const data = {
    ...fields, slug, releaseDate,
    releaseYear: input.releaseLocal ? Number(input.releaseLocal.slice(0, 4)) : null,
    publishedAt: input.status === "RELEASED" ? (existing?.publishedAt ?? now) : (existing?.publishedAt ?? null),
  };
  const children = {
    tracks: tracks.map((t, i) => ({ ...t, trackNumber: i + 1 })),
    platformLinks: links.map((l) => ({ platform: l.platform as Platform, url: l.url, label: l.label })),
  };

  const saved = await db.$transaction(async (tx) => {
    if (input.featured) await tx.release.updateMany({ where: { featured: true, ...(id ? { id: { not: id } } : {}) }, data: { featured: false } });
    const release = id
      ? await tx.release.update({ where: { id }, data: { ...data, tracks: { deleteMany: {}, create: children.tracks }, platformLinks: { deleteMany: {}, create: children.platformLinks } } })
      : await tx.release.create({ data: { ...data, tracks: { create: children.tracks }, platformLinks: { create: children.platformLinks } } });
    // Manual publication announces too; the unique job index prevents repeats after re-publishing.
    if (goesLive && release.notify) await enqueueAnnouncement(tx, release.id);
    // Withdrawing a release or turning alerts off stops anything not yet sent.
    if (!release.notify || release.status !== "RELEASED") {
      await tx.notificationDelivery.updateMany({ where: { job: { releaseId: release.id }, status: "PENDING" }, data: { status: "SKIPPED", error: "release withdrawn or alerts disabled" } });
    }
    await tx.auditLog.create({ data: { actor, action: id ? "release.updated" : "release.created", entity: "Release", entityId: release.id, meta: { title: release.title, status: release.status } } });
    return release;
  });
  // A due date on an already scheduled release is published right away.
  if (saved.status === "SCHEDULED" && saved.releaseDate! <= now) await publishDueReleases(now);
  return saved;
}

/** Storage cleanup is best effort: a failure must not undo a completed deletion. */
async function removeUnusedFiles(keys: string[]) {
  for (const key of keys) {
    const used = (await db.release.count({ where: { coverKey: key } })) + (await db.track.count({ where: { previewKey: key } }));
    if (!used) await deleteObject(key).catch((error) => console.error("Could not delete stored file", key, error));
  }
}

export async function deleteRelease(id: string, actor: string) {
  const release = await db.release.delete({ where: { id }, include: { tracks: true } });
  const keys = [release.coverKey, ...release.tracks.map((t) => t.previewKey)].filter((k): k is string => !!k);
  await removeUnusedFiles(keys);
  await db.auditLog.create({ data: { actor, action: "release.deleted", entity: "Release", entityId: id, meta: { title: release.title } } });
}

export async function saveArtist(input: ArtistInput, actor: string, id?: string) {
  const existing = id ? await db.artist.findUnique({ where: { id } }) : null;
  if (id && !existing) throw new HttpError(404, "Артист не найден");
  const slug = input.slug ?? existing?.slug ?? (await freeSlug(input.name, async (s) => !!(await db.artist.findUnique({ where: { slug: s } }))));
  const data = { ...input, slug, socialLinks: input.socialLinks as Prisma.InputJsonValue };
  const artist = id ? await db.artist.update({ where: { id }, data }) : await db.artist.create({ data });
  await db.auditLog.create({ data: { actor, action: id ? "artist.updated" : "artist.created", entity: "Artist", entityId: artist.id, meta: { name: artist.name } } });
  return artist;
}

export async function deleteArtist(id: string, actor: string) {
  if (await db.release.count({ where: { artistId: id } })) throw new HttpError(409, "У артиста есть релизы. Сначала переназначьте или удалите их.");
  const artist = await db.artist.delete({ where: { id } });
  await db.auditLog.create({ data: { actor, action: "artist.deleted", entity: "Artist", entityId: id, meta: { name: artist.name } } });
}

/** Changing the label timezone keeps each pending release at the same wall-clock time in the new zone. */
export async function saveSite(input: SiteSettings, actor: string, rezoneScheduled: boolean, now = new Date()) {
  await db.$transaction(async (tx) => {
    await tx.setting.upsert({ where: { key: "site" }, create: { key: "site", value: input }, update: { value: input } });
    if (rezoneScheduled) {
      const pending = await tx.release.findMany({ where: { status: "SCHEDULED", releaseDate: { gt: now }, timezone: { not: input.timezone } } });
      for (const r of pending) {
        await tx.release.update({ where: { id: r.id }, data: { timezone: input.timezone, releaseDate: zonedToUtc(r.releaseLocal!, input.timezone) } });
      }
    }
    await tx.auditLog.create({ data: { actor, action: "settings.updated", entity: "Setting", entityId: "site", meta: { rezoneScheduled } } });
  });
}
