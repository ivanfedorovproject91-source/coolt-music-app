import "server-only";
import { randomUUID } from "node:crypto";
import { parseBuffer } from "music-metadata";
import sharp from "sharp";
import { HttpError } from "./http";
import { publicUrl, putObject } from "./storage";

export const LIMITS = { image: 10 * 1024 * 1024, audio: 20 * 1024 * 1024 };
export type UploadKind = "cover" | "photo" | "preview";

/** Detects the container from file content; the client-supplied name and MIME type are ignored. */
export function sniffAudio(b: Buffer): { ext: string; mime: string } | null {
  if (b.length < 16) return null;
  const ascii = (a: number, z: number) => b.subarray(a, z).toString("latin1");
  if (ascii(0, 3) === "ID3") return { ext: "mp3", mime: "audio/mpeg" };
  if (b[0] === 0xff && (b[1]! & 0xf6) === 0xf0) return { ext: "aac", mime: "audio/aac" };
  if (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0 && (b[1]! & 0x06) !== 0) return { ext: "mp3", mime: "audio/mpeg" };
  if (ascii(4, 8) === "ftyp" && /^(M4A |M4B |mp4|isom|iso2|dash)/.test(ascii(8, 12))) return { ext: "m4a", mime: "audio/mp4" };
  if (ascii(0, 4) === "OggS") return { ext: "ogg", mime: "audio/ogg" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return { ext: "wav", mime: "audio/wav" };
  return null;
}

export async function storeUpload(kind: UploadKind, data: Buffer) {
  const max = kind === "preview" ? LIMITS.audio : LIMITS.image;
  if (!data.length) throw new HttpError(422, "Файл пустой");
  if (data.length > max) throw new HttpError(413, `Файл больше ${max / 1024 / 1024} МБ`);

  if (kind === "preview") {
    const type = sniffAudio(data);
    if (!type) throw new HttpError(415, "Поддерживаются MP3, M4A/AAC, OGG и WAV");
    let duration: number | null = null;
    try {
      const meta = await parseBuffer(data, { mimeType: type.mime }, { duration: true });
      if (!meta.format.duration || meta.format.duration <= 0) throw new Error("no audio");
      duration = Math.round(meta.format.duration);
    } catch {
      throw new HttpError(415, "Не удалось прочитать аудио: файл повреждён");
    }
    const key = `previews/${randomUUID()}.${type.ext}`;
    await putObject(key, data, type.mime);
    return { key, url: publicUrl(key)!, duration };
  }

  let output: Buffer;
  try {
    const image = sharp(data, { limitInputPixels: 50_000_000, failOn: "error" });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) throw new Error("format");
    if ((meta.width ?? 0) < 500 || (meta.height ?? 0) < 500) throw new HttpError(422, "Минимальный размер изображения — 500×500");
    // Re-encoding strips metadata and anything hidden in the original file.
    output = await image.rotate().resize({ width: 1600, height: 1600, fit: "cover", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(415, "Поддерживаются изображения JPEG, PNG и WebP");
  }
  const key = `${kind === "cover" ? "covers" : "photos"}/${randomUUID()}.webp`;
  await putObject(key, output, "image/webp");
  return { key, url: publicUrl(key)!, duration: null };
}
