import { Readable } from "node:stream";
import { localFile } from "@/server/storage";

const TYPES: Record<string, string> = { webp: "image/webp", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", wav: "audio/wav" };

/** Serves the local storage driver. Byte ranges are required for seeking and for iOS audio. */
export async function GET(request: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const key = (await ctx.params).key.join("/");
  const file = localFile(key);
  const info = await file?.stat().catch(() => null);
  if (!file || !info) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = {
    "Content-Type": TYPES[key.split(".").pop()!]!, "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff",
  };
  let start = 0, end = info.size - 1, status = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(Number(range[2]), end); }
    else start = Math.max(info.size - Number(range[2]), 0);
    if (start > end || start >= info.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
  }
  headers["Content-Length"] = String(end - start + 1);
  return new Response(Readable.toWeb(file.stream(start, end)) as ReadableStream, { status, headers });
}
