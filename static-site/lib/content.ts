/** Shape and rules of content/catalog.json, shared by the admin page, the build and the notifier. */
import { PLATFORMS, platformUrlError, safeHttpsUrl, type PlatformKey } from "@/lib/platforms";
import { isValidTimeZone, zonedToUtc } from "@/lib/time";

export type Status = "DRAFT" | "SCHEDULED" | "RELEASED" | "ARCHIVED";
export type Link = { label: string; url: string };
export type ContentTrack = { title: string; mixName: string; credit: string; preview: string; duration: number | null };
export type ContentRelease = {
  slug: string; title: string; artist: string; artistCredit: string; genre: string; catalogNumber: string; description: string;
  cover: string; releaseLocal: string; status: Status; announce: boolean; notify: boolean; featured: boolean;
  tracks: ContentTrack[]; links: { platform: PlatformKey; url: string; label: string }[];
};
export type ContentArtist = { slug: string; name: string; style: string; biography: string; photo: string; featured: boolean; socialLinks: Link[] };
export type Catalog = {
  site: { slogan: string; about: string; contactEmail: string; timezone: string; telegramChannel: string; links: Link[] };
  artists: ContentArtist[]; releases: ContentRelease[];
};

export const MEDIA_RE = /^(covers|photos|previews)\/[a-z0-9-]{8,60}\.(jpg|png|webp|mp3|m4a|aac|ogg|wav)$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function releaseInstant(r: ContentRelease, timezone: string): Date | null {
  try { return r.releaseLocal ? zonedToUtc(r.releaseLocal, timezone) : null; } catch { return null; }
}

/** What the public may see right now. */
export function visibility(r: ContentRelease, timezone: string, now: Date): "released" | "upcoming" | "hidden" {
  const at = releaseInstant(r, timezone);
  if (r.status === "RELEASED") return at && at > now ? "hidden" : "released";
  if (r.status !== "SCHEDULED" || !at) return "hidden";
  return at <= now ? "released" : r.announce ? "upcoming" : "hidden";
}

const clock = (at: Date, timeZone: string) => new Intl.DateTimeFormat("ru-RU", { timeZone, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(at);

/**
 * Checked by the admin page when saving, not by the build: "Released" with a future time would
 * be silently hidden, but such a record must not stop the whole site from being rebuilt.
 */
export function futureReleasedError(r: ContentRelease, timezone: string, now = new Date()): string | null {
  const at = releaseInstant(r, timezone);
  if (r.status !== "RELEASED" || !at || at <= now) return null;
  return `Это время ещё не наступило: сейчас в поясе ${timezone} ${clock(now, timezone)}, а релиз назначен на ${clock(at, timezone)}. Укажите прошедшее время или выберите статус Scheduled.`;
}

export const nowIn = (timezone: string, now = new Date()) => clock(now, timezone);

export function validateCatalog(c: Catalog): string[] {
  const errors: string[] = [];
  const media = (value: string, folder: string, where: string) => {
    if (value && !(MEDIA_RE.test(value) && value.startsWith(`${folder}/`))) errors.push(`${where}: некорректный файл`);
  };
  const unique = (values: string[], what: string) => {
    const seen = new Set<string>();
    for (const v of values.filter(Boolean)) { if (seen.has(v)) errors.push(`${what} «${v}» повторяется`); seen.add(v); }
  };
  if (!isValidTimeZone(c.site.timezone)) errors.push("Неизвестный часовой пояс");
  for (const l of c.site.links) if (!safeHttpsUrl(l.url) || !l.label.trim()) errors.push(`Ссылка лейбла «${l.label}»: нужны название и адрес https://`);
  unique(c.artists.map((a) => a.slug), "Адрес артиста");
  unique(c.releases.map((r) => r.slug), "Адрес релиза");
  unique(c.releases.map((r) => r.catalogNumber), "Каталожный номер");
  for (const a of c.artists) {
    const who = `Артист «${a.name || a.slug}»`;
    if (!a.name.trim()) errors.push(`${who}: укажите имя`);
    if (!SLUG_RE.test(a.slug)) errors.push(`${who}: некорректный адрес страницы`);
    media(a.photo, "photos", who);
    for (const l of a.socialLinks) if (!safeHttpsUrl(l.url) || !l.label.trim()) errors.push(`${who}: у ссылки нужны название и адрес https://`);
  }
  for (const r of c.releases) {
    const what = `Релиз «${r.title || r.slug}»`;
    if (!r.title.trim()) errors.push(`${what}: укажите название`);
    if (!SLUG_RE.test(r.slug)) errors.push(`${what}: некорректный адрес страницы`);
    if (!c.artists.some((a) => a.slug === r.artist)) errors.push(`${what}: выберите артиста`);
    if (r.releaseLocal && !releaseInstant(r, c.site.timezone)) errors.push(`${what}: некорректная дата`);
    media(r.cover, "covers", what);
    for (const t of r.tracks) { if (!t.title.trim()) errors.push(`${what}: у трека нет названия`); media(t.preview, "previews", what); }
    for (const l of r.links) {
      if (!(l.platform in PLATFORMS)) errors.push(`${what}: неизвестная площадка`);
      else { const problem = platformUrlError(l.platform, l.url); if (problem) errors.push(`${what}: ${problem}`); }
    }
    if (new Set(r.links.map((l) => l.platform)).size !== r.links.length) errors.push(`${what}: площадка добавлена дважды`);
    if (r.status === "SCHEDULED" || r.status === "RELEASED") {
      if (!r.releaseLocal) errors.push(`${what}: нужна дата релиза`);
      if (!r.cover) errors.push(`${what}: нужна обложка`);
      if (!r.tracks.length) errors.push(`${what}: добавьте хотя бы один трек`);
    }
  }
  return errors;
}
