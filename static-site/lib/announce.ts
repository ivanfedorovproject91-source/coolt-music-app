import { visibility, releaseInstant, type Catalog, type ContentRelease } from "./content";

export const ANNOUNCE_WINDOW_MS = 72 * 3_600_000;

/** Newly released music that has not been announced. Old releases added later are never broadcast. */
export function dueAnnouncements(catalog: Catalog, announced: string[], now = new Date()): ContentRelease[] {
  const tz = catalog.site.timezone;
  return catalog.releases.filter((r) => {
    const at = releaseInstant(r, tz);
    return r.notify && !announced.includes(r.slug) && visibility(r, tz, now) === "released" && !!at && now.getTime() - at.getTime() < ANNOUNCE_WINDOW_MS;
  });
}
