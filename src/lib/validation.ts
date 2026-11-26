import { z } from "zod";
import { PLATFORM_KEYS, platformUrlError, safeHttpsUrl } from "./platforms";
import { isValidTimeZone, zonedToUtc } from "./time";

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => text(max).nullish().transform((v) => v || null);
export const storageKey = z.string().regex(/^(covers|photos|previews)\/[a-f0-9-]{36}\.(webp|mp3|m4a|aac|ogg|wav)$/, "Некорректный файл");
const keyIn = (folder: string) => storageKey.refine((k) => k.startsWith(`${folder}/`), "Файл не того типа").nullish().transform((v) => v || null);

export const httpsUrl = z.string().trim().max(500).refine((v) => !!safeHttpsUrl(v), "Нужна ссылка https://");
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Только латиница, цифры и дефис").max(80);

export const trackSchema = z.object({
  title: text(200).min(1, "У трека нет названия"),
  mixName: optionalText(120),
  artistCredit: optionalText(200),
  previewKey: keyIn("previews"),
  duration: z.number().int().min(0).max(36000).nullish().transform((v) => v ?? null),
});

export const linkSchema = z
  .object({ platform: z.enum(PLATFORM_KEYS as [string, ...string[]]), url: z.string().trim().max(500), label: optionalText(60) })
  .superRefine((v, ctx) => {
    const error = platformUrlError(v.platform as (typeof PLATFORM_KEYS)[number], v.url);
    if (error) ctx.addIssue({ code: "custom", path: ["url"], message: error });
  });

export const releaseSchema = z
  .object({
    title: text(200).min(1, "Укажите название"),
    slug: slug.optional().or(z.literal("").transform(() => undefined)),
    artistId: z.string().min(1, "Выберите артиста"),
    artistCredit: optionalText(200),
    genreId: z.string().nullish().transform((v) => v || null),
    coverKey: keyIn("covers"),
    releaseLocal: z.string().nullish().transform((v) => v || null),
    timezone: z.string().refine(isValidTimeZone, "Неизвестный часовой пояс"),
    catalogNumber: optionalText(40),
    description: text(5000).default(""),
    status: z.enum(["DRAFT", "SCHEDULED", "RELEASED", "ARCHIVED"]),
    announce: z.boolean().default(true),
    notify: z.boolean().default(true),
    featured: z.boolean().default(false),
    tracks: z.array(trackSchema).max(100),
    links: z.array(linkSchema).max(PLATFORM_KEYS.length),
  })
  .superRefine((v, ctx) => {
    const fail = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.releaseLocal) {
      try { zonedToUtc(v.releaseLocal, v.timezone); } catch { fail("releaseLocal", "Некорректная дата"); }
    }
    if (v.status === "SCHEDULED" || v.status === "RELEASED") {
      if (!v.releaseLocal) fail("releaseLocal", "Для этого статуса нужна дата релиза");
      if (!v.tracks.length) fail("tracks", "Добавьте хотя бы один трек");
      if (!v.coverKey) fail("coverKey", "Загрузите обложку");
    }
    if (new Set(v.links.map((l) => l.platform)).size !== v.links.length) fail("links", "Каждую площадку можно добавить один раз");
    if (v.featured && v.status !== "RELEASED" && v.status !== "SCHEDULED") fail("featured", "Featured может быть только опубликованный или запланированный релиз");
  });
export type ReleaseInput = z.infer<typeof releaseSchema>;

export const artistSchema = z.object({
  name: text(160).min(1, "Укажите имя"),
  slug: slug.optional().or(z.literal("").transform(() => undefined)),
  photoKey: keyIn("photos"),
  biography: text(5000).default(""),
  style: text(200).default(""),
  socialLinks: z.array(z.object({ label: text(40).min(1), url: httpsUrl })).max(12).default([]),
  featured: z.boolean().default(false),
});
export type ArtistInput = z.infer<typeof artistSchema>;

export const siteSchema = z.object({
  slogan: text(160),
  about: text(8000),
  links: z.array(z.object({ label: text(40).min(1), url: httpsUrl })).max(20),
  contactEmail: z.union([z.email(), z.literal("")]),
  timezone: z.string().refine(isValidTimeZone, "Неизвестный часовой пояс"),
});
export type SiteSettings = z.infer<typeof siteSchema>;
