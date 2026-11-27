import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const driver = () => (process.env.STORAGE_DRIVER === "s3" ? "s3" : "local");
const localRoot = () => path.resolve(/* turbopackIgnore: true */ process.env.LOCAL_STORAGE_DIR || "./storage");
let s3: S3Client | undefined;

function s3Client() {
  return (s3 ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
  }));
}

export const KEY_RE = /^(covers|photos|previews)\/[a-f0-9-]{36}\.(webp|mp3|m4a|aac|ogg|wav)$/;

export function publicUrl(key: string | null): string | null {
  if (!key) return null;
  if (driver() === "s3") return `${(process.env.S3_PUBLIC_URL ?? "").replace(/\/+$/, "")}/${key}`;
  return `/media/${key}`;
}

export function localFile(key: string) {
  if (!KEY_RE.test(key)) return null;
  const file = path.join(/* turbopackIgnore: true */ localRoot(), key);
  return { stat: () => stat(file), stream: (start: number, end: number) => createReadStream(file, { start, end }) };
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  if (!KEY_RE.test(key)) throw new Error("Invalid storage key");
  if (driver() === "s3") {
    await s3Client().send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable" }));
    return;
  }
  const file = path.join(/* turbopackIgnore: true */ localRoot(), key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}

export async function deleteObject(key: string) {
  if (!KEY_RE.test(key)) return;
  if (driver() === "s3") await s3Client().send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  else await import("node:fs/promises").then((fs) => fs.rm(path.join(/* turbopackIgnore: true */ localRoot(), key), { force: true }));
}
