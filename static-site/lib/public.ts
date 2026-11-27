/** Turns the catalogue into what is published. Anything not yet public never reaches the output. */
import { PRIMARY_PLATFORMS } from "@/lib/platforms";
import type { ArtistCardView, ReleaseDetailView } from "@/lib/types";
import { releaseInstant, visibility, type Catalog } from "./content";

export type PublicRelease = ReleaseDetailView & { at: number; featured: boolean };
export type PublicArtist = ArtistCardView & { biography: string; socialLinks: { label: string; url: string }[]; featured: boolean };
export type PublicData = { site: Catalog["site"]; releases: PublicRelease[]; artists: PublicArtist[]; media: string[]; builtAt: number };

export function toPublic(c: Catalog, base: string, now = new Date()): PublicData {
  const media = new Set<string>();
  const url = (file: string) => { if (!file) return null; media.add(file); return `${base}/media/${file}`; };
  const tz = c.site.timezone;
  const releases: PublicRelease[] = [];
  for (const r of c.releases) {
    const state = visibility(r, tz, now);
    const artist = c.artists.find((a) => a.slug === r.artist);
    if (state === "hidden" || !artist) continue;
    const upcoming = state === "upcoming";
    const credit = r.artistCredit || artist.name;
    const rank = (p: string) => { const i = (PRIMARY_PLATFORMS as string[]).indexOf(p); return i < 0 ? 99 : i; };
    releases.push({
      id: r.slug, slug: r.slug, title: r.title, credit, coverUrl: url(r.cover), releaseLocal: r.releaseLocal || null, genre: r.genre || null,
      catalogNumber: r.catalogNumber || null, upcoming, isDemo: false, description: r.description, artist: { name: artist.name, slug: artist.slug },
      at: releaseInstant(r, tz)?.getTime() ?? 0, featured: r.featured,
      tracks: r.tracks.map((t, i) => ({ id: `${r.slug}-${i + 1}`, number: i + 1, title: t.title, mixName: t.mixName || null, credit: t.credit || credit, duration: t.duration, previewUrl: upcoming ? null : url(t.preview) })),
      links: upcoming ? [] : r.links.map((l) => ({ platform: l.platform, url: l.url, label: l.label || null })).sort((a, b) => rank(a.platform) - rank(b.platform)),
    });
  }
  releases.sort((a, b) => b.at - a.at);
  const artists = c.artists
    .filter((a) => a.featured || releases.some((r) => r.artist.slug === a.slug))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((a) => ({ slug: a.slug, name: a.name, style: a.style, biography: a.biography, socialLinks: a.socialLinks, featured: a.featured, photoUrl: url(a.photo), isDemo: false }));
  return { site: c.site, releases, artists, media: [...media], builtAt: now.getTime() };
}
