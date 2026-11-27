import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { PRIMARY_PLATFORMS, type PlatformKey } from "@/lib/platforms";
import type { ArtistCardView, ReleaseCardView, ReleaseDetailView } from "@/lib/types";
import { db } from "./db";
import { publicUrl } from "./storage";

/**
 * Visibility is derived from the clock, so the catalog is correct even if the scheduler is late.
 * The scheduler persists the status change and sends notifications.
 */
export const releasedWhere = (now: Date): Prisma.ReleaseWhereInput => ({
  OR: [{ status: "RELEASED" }, { status: "SCHEDULED", releaseDate: { lte: now } }],
});
export const upcomingWhere = (now: Date): Prisma.ReleaseWhereInput => ({ status: "SCHEDULED", announce: true, releaseDate: { gt: now } });
export const visibleWhere = (now: Date): Prisma.ReleaseWhereInput => ({ OR: [releasedWhere(now), upcomingWhere(now)] });

export const releaseInclude = {
  artist: true, genre: true,
  tracks: { orderBy: { trackNumber: "asc" } },
  platformLinks: true,
} satisfies Prisma.ReleaseInclude;
type FullRelease = Prisma.ReleaseGetPayload<{ include: typeof releaseInclude }>;
type CardRelease = Prisma.ReleaseGetPayload<{ include: { artist: true; genre: true } }>;

const isUpcoming = (r: { status: string; releaseDate: Date | null }, now: Date) => r.status === "SCHEDULED" && !!r.releaseDate && r.releaseDate > now;

export function toCard(r: CardRelease, now = new Date()): ReleaseCardView {
  return {
    id: r.id, slug: r.slug, title: r.title, credit: r.artistCredit || r.artist.name, coverUrl: publicUrl(r.coverKey),
    releaseLocal: r.releaseLocal, genre: r.genre?.name ?? null, catalogNumber: r.catalogNumber, upcoming: isUpcoming(r, now), isDemo: r.isDemo,
  };
}

export function toDetail(r: FullRelease, now = new Date()): ReleaseDetailView {
  const card = toCard(r, now);
  const rank = (p: string) => { const i = (PRIMARY_PLATFORMS as string[]).indexOf(p); return i === -1 ? 99 : i; };
  return {
    ...card,
    description: r.description,
    artist: { name: r.artist.name, slug: r.artist.slug },
    // Audio and store links stay private until release time.
    tracks: r.tracks.map((t) => ({ id: t.id, number: t.trackNumber, title: t.title, mixName: t.mixName, credit: t.artistCredit || card.credit, duration: t.duration, previewUrl: card.upcoming ? null : publicUrl(t.previewKey) })),
    links: card.upcoming ? [] : [...r.platformLinks].sort((a, b) => rank(a.platform) - rank(b.platform)).map((l) => ({ platform: l.platform as PlatformKey, url: l.url, label: l.label })),
  };
}

export const CATALOG_TABS = ["all", "new", "released", "upcoming"] as const;
export const NEW_WINDOW_DAYS = 30;
export type CatalogFilters = { q?: string; genre?: string; year?: number; tab?: (typeof CATALOG_TABS)[number]; sort?: "newest" | "oldest"; take?: number };

export async function searchReleases(filters: CatalogFilters, now = new Date()) {
  const { q, genre, year, tab = "all", sort = "newest", take = 24 } = filters;
  const scope =
    tab === "upcoming" ? upcomingWhere(now)
    : tab === "released" ? releasedWhere(now)
    : tab === "new" ? { AND: [releasedWhere(now), { releaseDate: { gte: new Date(now.getTime() - NEW_WINDOW_DAYS * 86_400_000) } }] }
    : visibleWhere(now);
  const and: Prisma.ReleaseWhereInput[] = [scope];
  const term = q?.trim().slice(0, 100);
  if (term) {
    const match = { contains: term, mode: "insensitive" as const };
    and.push({ OR: [
      { title: match }, { artistCredit: match }, { catalogNumber: match }, { artist: { name: match } },
      // Tracklists of unreleased music are not searchable.
      { AND: [releasedWhere(now), { tracks: { some: { OR: [{ title: match }, { artistCredit: match }] } } }] },
    ] });
  }
  if (genre) and.push({ genre: { slug: genre } });
  if (year) and.push({ releaseYear: year });
  const where = { AND: and };
  const direction = sort === "oldest" ? "asc" : "desc";
  const [rows, total] = await Promise.all([
    db.release.findMany({ where, include: { artist: true, genre: true }, orderBy: [{ releaseDate: direction }, { id: direction }], take }),
    db.release.count({ where }),
  ]);
  return { releases: rows.map((r) => toCard(r, now)), total };
}

export async function filterOptions(now = new Date()) {
  const where = visibleWhere(now);
  const [genres, years] = await Promise.all([
    db.genre.findMany({ where: { releases: { some: where } }, orderBy: { name: "asc" } }),
    db.release.findMany({ where: { AND: [where, { releaseYear: { not: null } }] }, distinct: ["releaseYear"], select: { releaseYear: true }, orderBy: { releaseYear: "desc" } }),
  ]);
  return { genres: genres.map((g) => ({ slug: g.slug, name: g.name })), years: years.map((y) => y.releaseYear!) };
}

export async function homeData(now = new Date()) {
  const include = { artist: true, genre: true } as const;
  const [flagged, latest, upcoming, artists] = await Promise.all([
    db.release.findFirst({ where: { AND: [visibleWhere(now), { featured: true }] }, include: releaseInclude }),
    db.release.findMany({ where: releasedWhere(now), include, orderBy: { releaseDate: "desc" }, take: 7 }),
    db.release.findMany({ where: upcomingWhere(now), include, orderBy: { releaseDate: "asc" }, take: 6 }),
    db.artist.findMany({ where: { featured: true }, orderBy: { name: "asc" }, take: 8 }),
  ]);
  const fallback = flagged ?? (latest[0] ? await db.release.findUnique({ where: { id: latest[0].id }, include: releaseInclude }) : null);
  const featured = fallback ? toDetail(fallback, now) : null;
  return {
    featured,
    latest: latest.filter((r) => r.id !== featured?.id).slice(0, 6).map((r) => toCard(r, now)),
    upcoming: upcoming.filter((r) => r.id !== featured?.id).map((r) => toCard(r, now)),
    artists: artists.map(toArtistCard),
  };
}

export async function getPublicRelease(slug: string, now = new Date()) {
  const release = await db.release.findFirst({ where: { AND: [{ slug }, visibleWhere(now)] }, include: releaseInclude });
  return release ? toDetail(release, now) : null;
}

export function toArtistCard(a: { slug: string; name: string; style: string; photoKey: string | null; isDemo: boolean }): ArtistCardView {
  return { slug: a.slug, name: a.name, style: a.style, photoUrl: publicUrl(a.photoKey), isDemo: a.isDemo };
}

/** Artists become public once they have a visible release or are featured. */
const publicArtist = (now: Date): Prisma.ArtistWhereInput => ({ OR: [{ featured: true }, { releases: { some: visibleWhere(now) } }] });

export async function listPublicArtists(now = new Date()) {
  return (await db.artist.findMany({ where: publicArtist(now), orderBy: { name: "asc" } })).map(toArtistCard);
}

export async function getPublicArtist(slug: string, now = new Date()) {
  const artist = await db.artist.findFirst({
    where: { AND: [{ slug }, publicArtist(now)] },
    include: { releases: { where: visibleWhere(now), include: { artist: true, genre: true }, orderBy: { releaseDate: "desc" } } },
  });
  if (!artist) return null;
  return {
    ...toArtistCard(artist), biography: artist.biography,
    socialLinks: artist.socialLinks as { label: string; url: string }[],
    releases: artist.releases.map((r) => toCard(r, now)),
  };
}
