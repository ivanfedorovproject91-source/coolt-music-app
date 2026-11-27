import { describe, expect, it } from "vitest";
import { dueAnnouncements } from "../static-site/lib/announce";
import { futureReleasedError, validateCatalog, type Catalog, type ContentRelease } from "../static-site/lib/content";
import { toPublic } from "../static-site/lib/public";
import real from "../content/catalog.json";
import fixture from "./fixtures/empty-catalog.json";

const release = (over: Partial<ContentRelease>): ContentRelease => ({
  slug: "a", title: "A", artist: "x", artistCredit: "", genre: "", catalogNumber: "", description: "", cover: "covers/aaaaaaaa.jpg",
  releaseLocal: "2027-01-10T10:00", status: "SCHEDULED", announce: true, notify: true, featured: false,
  tracks: [{ title: "T", mixName: "", credit: "", preview: "previews/aaaaaaaa.mp3", duration: 30 }],
  links: [{ platform: "BEATPORT", url: "https://www.beatport.com/release/a/1", label: "" }], ...over,
});
const catalog = (releases: ContentRelease[]): Catalog => ({ ...(fixture as Catalog), artists: [{ slug: "x", name: "X", style: "", biography: "", photo: "", featured: false, socialLinks: [] }], releases });
const before = new Date("2027-01-10T08:59:00Z");
const after = new Date("2027-01-10T09:01:00Z");

describe("GitHub Pages edition", () => {
  it("accepts the committed catalogue", () => expect(validateCatalog(real as Catalog)).toEqual([]));

  it("keeps previews, links and their files out of the site until release time", () => {
    const early = toPublic(catalog([release({})]), "/base", before);
    expect(early.releases[0]).toMatchObject({ upcoming: true, links: [] });
    expect(JSON.stringify(early)).not.toContain(".mp3");
    expect(early.media).toEqual(["covers/aaaaaaaa.jpg"]);
    const live = toPublic(catalog([release({})]), "/base", after);
    expect(live.releases[0]!.tracks[0]!.previewUrl).toBe("/base/media/previews/aaaaaaaa.mp3");
    expect(live.releases[0]!.links).toHaveLength(1);
  });

  it("never publishes drafts, archived or unannounced releases", () => {
    const hidden = [release({ status: "DRAFT" }), release({ slug: "b", status: "ARCHIVED" }), release({ slug: "c", announce: false })];
    const data = toPublic(catalog(hidden), "", before);
    expect(data.releases).toEqual([]);
    expect(data.media).toEqual([]);
    expect(data.artists).toEqual([]);
  });

  it("announces a fresh release once and never an old one", () => {
    const c = catalog([release({}), release({ slug: "old", status: "RELEASED", releaseLocal: "2026-01-01T10:00" })]);
    expect(dueAnnouncements(c, [], before)).toEqual([]);
    expect(dueAnnouncements(c, [], after).map((r) => r.slug)).toEqual(["a"]);
    expect(dueAnnouncements(c, ["a"], after)).toEqual([]);
  });

  it("flags Released with a future time without breaking the build", () => {
    const early = release({ status: "RELEASED" });
    expect(futureReleasedError(early, "Europe/Warsaw", before)).toContain("ещё не наступило");
    expect(futureReleasedError(early, "Europe/Warsaw", after)).toBeNull();
    expect(validateCatalog(catalog([early]))).toEqual([]);
  });

  it("rejects bad links, paths and incomplete releases", () => {
    const bad = release({ cover: "covers/../../x.jpg", links: [{ platform: "BEATPORT", url: "https://evil.example", label: "" }], tracks: [] });
    expect(validateCatalog(catalog([bad])).length).toBeGreaterThanOrEqual(3);
  });
});
