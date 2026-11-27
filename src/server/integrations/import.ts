import "server-only";
import { z } from "zod";
import { PLATFORM_KEYS, platformUrlError, type PlatformKey } from "@/lib/platforms";
import { slugify } from "@/lib/slug";
import { releaseSchema } from "@/lib/validation";
import { saveArtist, saveRelease } from "../admin-service";
import { db } from "../db";
import { HttpError } from "../http";
import { getSite } from "../settings";
import { parseCsv } from "./csv";

const rowSchema = z.object({
  catalogNumber: z.string().trim().min(1, "нет catalogNumber").max(40),
  title: z.string().trim().min(1, "нет title").max(200),
  artist: z.string().trim().min(1, "нет artist").max(160),
  releaseDate: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?)?$/, "releaseDate: формат YYYY-MM-DD").default(""),
  genre: z.string().trim().max(60).default(""),
  description: z.string().max(5000).default(""),
  tracks: z.array(z.object({ title: z.string().trim().min(1).max(200), mixName: z.string().trim().max(120).nullish() })).max(100).default([]),
  links: z.partialRecord(z.enum(PLATFORM_KEYS as [PlatformKey, ...PlatformKey[]]), z.string()).default({}),
});
export type ImportRow = z.infer<typeof rowSchema>;

export const CSV_COLUMNS = ["catalogNumber", "title", "artist", "releaseDate", "genre", "description", "tracks", ...PLATFORM_KEYS.filter((k) => k !== "OTHER").map((k) => `url_${k.toLowerCase()}`)];

/** CSV: tracks are separated by "|", mix name follows "::". */
function fromCsv(record: Record<string, string>) {
  const get = (name: string) => record[name.toLowerCase()] ?? "";
  return {
    catalogNumber: get("catalogNumber"), title: get("title"), artist: get("artist"), releaseDate: get("releaseDate"),
    genre: get("genre"), description: get("description"),
    tracks: get("tracks").split("|").map((t) => t.trim()).filter(Boolean).map((t) => { const [title, mixName] = t.split("::"); return { title: title!, mixName }; }),
    links: Object.fromEntries(PLATFORM_KEYS.map((k) => [k, get(`url_${k.toLowerCase()}`)]).filter(([, v]) => v)),
  };
}

export function parseImport(format: "csv" | "json", content: string): unknown[] {
  try {
    if (format === "csv") return parseCsv(content).map(fromCsv);
    const data: unknown = JSON.parse(content);
    const list = Array.isArray(data) ? data : (data as { releases?: unknown })?.releases;
    if (!Array.isArray(list)) throw new Error("ожидается массив или { \"releases\": [...] }");
    return list;
  } catch (error) {
    throw new HttpError(422, `Не удалось прочитать файл: ${(error as Error).message}`);
  }
}

export type ImportReportRow = { row: number; catalogNumber: string; title: string; result: "new" | "created" | "duplicate" | "error"; message?: string };

/** Validates every row; with `commit` creates DRAFT releases. Existing catalogue numbers are never overwritten. */
export async function runImport(options: { format: "csv" | "json"; content: string; fileName?: string; commit: boolean; actor: string }) {
  const rows = parseImport(options.format, options.content);
  if (!rows.length) throw new HttpError(422, "В файле нет записей");
  if (rows.length > 500) throw new HttpError(422, "Не больше 500 релизов за один импорт");
  const { timezone } = await getSite();
  const seen = new Set<string>();
  const report: ImportReportRow[] = [];

  for (const [index, raw] of rows.entries()) {
    const entry: ImportReportRow = { row: index + 1, catalogNumber: String((raw as ImportRow)?.catalogNumber ?? ""), title: String((raw as ImportRow)?.title ?? ""), result: "error" };
    report.push(entry);
    try {
      const row = rowSchema.parse(raw);
      for (const [platform, url] of Object.entries(row.links)) {
        const problem = platformUrlError(platform as PlatformKey, url!);
        if (problem) throw new Error(problem);
      }
      const duplicate = seen.has(row.catalogNumber) || !!(await db.release.findUnique({ where: { catalogNumber: row.catalogNumber } }));
      seen.add(row.catalogNumber);
      if (duplicate) { entry.result = "duplicate"; continue; }
      const releaseLocal = row.releaseDate ? (row.releaseDate.length === 10 ? `${row.releaseDate}T00:00` : row.releaseDate) : null;
      // Validate the whole draft before creating any related records.
      const draft = {
        title: row.title, artistId: "pending", releaseLocal, timezone, catalogNumber: row.catalogNumber, description: row.description,
        status: "DRAFT" as const, tracks: row.tracks, links: Object.entries(row.links).map(([platform, url]) => ({ platform, url: url! })),
      };
      releaseSchema.parse(draft);
      if (!options.commit) { entry.result = "new"; continue; }
      const artist = (await db.artist.findFirst({ where: { name: { equals: row.artist, mode: "insensitive" } } }))
        ?? (await saveArtist({ name: row.artist, photoKey: null, biography: "", style: "", socialLinks: [], featured: false }, options.actor));
      let genreId: string | null = null;
      if (row.genre && slugify(row.genre)) {
        genreId = (await db.genre.upsert({ where: { slug: slugify(row.genre) }, create: { slug: slugify(row.genre), name: row.genre }, update: {} })).id;
      }
      await saveRelease(releaseSchema.parse({ ...draft, artistId: artist.id, genreId }), options.actor);
      entry.result = "created";
    } catch (error) {
      entry.message = error instanceof z.ZodError ? error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : (error as Error).message.slice(0, 300);
    }
  }

  const count = (result: ImportReportRow["result"]) => report.filter((r) => r.result === result).length;
  const summary = { total: report.length, new: count("new"), created: count("created"), duplicate: count("duplicate"), error: count("error") };
  if (options.commit) {
    await db.importJob.create({ data: {
      source: options.format, fileName: options.fileName?.slice(0, 200), createdBy: options.actor,
      status: summary.error === 0 ? "COMPLETED" : summary.created > 0 ? "PARTIAL" : "FAILED",
      total: summary.total, created: summary.created, skipped: summary.duplicate + summary.error, report: report as unknown as object[],
    } });
  }
  return { summary, report };
}
