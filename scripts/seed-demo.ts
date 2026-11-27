/**
 * DEVELOPMENT ONLY. Creates clearly labelled DEMO content: generated artwork and synthesised
 * tones, no real artists or music. `--clear` removes it. Refuses to run in production.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { PrismaClient, type Platform } from "../src/generated/prisma/client";
import { zonedToUtc } from "../src/lib/time";

if (process.env.NODE_ENV === "production" || (process.env.STORAGE_DRIVER ?? "local") !== "local") {
  console.error("Demo data is only for local development with STORAGE_DRIVER=local.");
  process.exit(1);
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const root = path.resolve(process.env.LOCAL_STORAGE_DIR || "./storage");

async function save(folder: string, ext: string, data: Buffer) {
  const key = `${folder}/${randomUUID()}.${ext}`;
  await mkdir(path.join(root, folder), { recursive: true });
  await writeFile(path.join(root, key), data);
  return key;
}

function artwork(variant: number) {
  const palette = [["#151515", "#d9f34a"], ["#d9f34a", "#0a0a0a"], ["#e8e8e4", "#0a0a0a"], ["#202020", "#e8e8e4"], ["#2b2fd0", "#e8e8e4"], ["#0a0a0a", "#ff5a36"]];
  const [bg, fg] = palette[variant % palette.length]!;
  const shapes = [
    Array.from({ length: 14 }, (_, i) => `<circle cx="600" cy="600" r="${40 + i * 38}" fill="none" stroke="${fg}" stroke-width="${3 + (i % 3) * 5}"/>`).join(""),
    Array.from({ length: 18 }, (_, i) => `<rect x="${60 + i * 60}" y="${180 + ((i * 97) % 340)}" width="${12 + (i % 4) * 9}" height="${320 + ((i * 53) % 300)}" fill="${fg}"/>`).join(""),
    `<circle cx="430" cy="600" r="300" fill="${fg}"/><circle cx="770" cy="600" r="300" fill="none" stroke="${fg}" stroke-width="64"/>`,
    Array.from({ length: 16 }, (_, i) => `<path d="M-100 ${i * 90} L1300 ${i * 90 - 420 + i * 22}" stroke="${fg}" stroke-width="${2 + i}"/>`).join(""),
  ][variant % 4]!;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200"><rect width="1200" height="1200" fill="${bg}"/>${shapes}<rect y="1050" width="1200" height="150" fill="#fff"/><text x="60" y="1155" font-family="sans-serif" font-size="96" font-weight="700" letter-spacing="14" fill="#000">DEMO</text></svg>`)).webp({ quality: 85 }).toBuffer();
}

/** 16 seconds of a synthesised kick and tone, 16-bit mono WAV. */
function tone(frequency: number, seconds = 16) {
  const rate = 22050, samples = rate * seconds, out = Buffer.alloc(44 + samples * 2);
  out.write("RIFF", 0); out.writeUInt32LE(36 + samples * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) {
    const t = i / rate, beat = t % 0.48;
    const kick = Math.sin(2 * Math.PI * (45 * beat + 6 * (1 - Math.exp(-beat * 28)))) * Math.exp(-beat * 9);
    const pad = Math.sin(2 * Math.PI * frequency * t) * 0.16 * (beat > 0.24 ? 1 : 0.2);
    const fade = Math.min(1, t * 4, (seconds - t) * 2);
    out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (kick * 0.55 + pad) * fade)) * 28000), 44 + i * 2);
  }
  return out;
}

const demoReleases = await db.release.findMany({ where: { isDemo: true }, include: { tracks: true } });
const demoArtists = await db.artist.findMany({ where: { isDemo: true } });
for (const key of [...demoReleases.flatMap((r) => [r.coverKey, ...r.tracks.map((t) => t.previewKey)]), ...demoArtists.map((a) => a.photoKey)]) {
  if (key) await rm(path.join(root, key), { force: true });
}
await db.release.deleteMany({ where: { isDemo: true } });
await db.artist.deleteMany({ where: { isDemo: true, releases: { none: {} } } });
await db.genre.deleteMany({ where: { slug: { startsWith: "demo-" }, releases: { none: {} } } });
if (process.argv.includes("--clear")) {
  console.log("Demo content removed.");
  await db.$disconnect();
  process.exit(0);
}

const genres = await Promise.all(["Melodic Techno", "Progressive House", "Minimal"].map((name) => {
  const slug = `demo-${name.toLowerCase().replace(/ /g, "-")}`;
  return db.genre.upsert({ where: { slug }, create: { slug, name: `${name} (demo)` }, update: {} });
}));
const artists = await Promise.all(["Demo Artist North", "Demo Artist Signal", "Demo Artist Vale"].map(async (name, i) =>
  db.artist.create({ data: { name, slug: name.toLowerCase().replace(/ /g, "-"), style: ["Melodic techno", "Progressive house", "Minimal"][i]!, biography: "DEMO profile for development. This is not a real artist.", photoKey: await save("photos", "webp", await artwork(i + 3)), featured: true, isDemo: true } })));

const hasFeatured = !!(await db.release.findFirst({ where: { featured: true } }));
const day = 86_400_000;
const local = (offsetDays: number) => `${new Date(Date.now() + offsetDays * day).toISOString().slice(0, 10)}T10:00`;
const plan = [
  { title: "Night Transit", offset: -4, artist: 0, genre: 0, tracks: ["Night Transit", "Platform Nine"], featured: true },
  { title: "Soft Pressure", offset: -18, artist: 1, genre: 1, tracks: ["Soft Pressure"] },
  { title: "Concrete Bloom", offset: -75, artist: 2, genre: 2, tracks: ["Concrete Bloom", "Rebar", "Pollen"] },
  { title: "Afterimage", offset: -160, artist: 0, genre: 1, tracks: ["Afterimage"] },
  { title: "A Very Long Demo Release Title To Check Wrapping", offset: -400, artist: 1, genre: 2, tracks: ["Untitled"], silent: true },
  { title: "Low Orbit", offset: 12, artist: 2, genre: 0, tracks: ["Low Orbit", "Perigee"] },
];
for (const [i, r] of plan.entries()) {
  const releaseLocal = local(r.offset);
  await db.release.create({ data: {
    title: r.title, slug: `demo-${r.title.toLowerCase().replace(/ /g, "-")}`, artistId: artists[r.artist]!.id, genreId: genres[r.genre]!.id,
    coverKey: await save("covers", "webp", await artwork(i)), releaseLocal, timezone: "Europe/Warsaw", releaseDate: zonedToUtc(releaseLocal, "Europe/Warsaw"),
    releaseYear: Number(releaseLocal.slice(0, 4)), catalogNumber: `DEMO00${i + 1}`, description: "DEMO release for development. Artwork is generated and audio is a synthesised tone.",
    status: r.offset > 0 ? "SCHEDULED" : "RELEASED", publishedAt: r.offset > 0 ? null : new Date(), notify: false, featured: !!r.featured && !hasFeatured, isDemo: true,
    tracks: { create: await Promise.all(r.tracks.map(async (title, n) => ({ trackNumber: n + 1, title, mixName: "Original Mix", previewKey: r.silent ? null : await save("previews", "wav", tone(110 * (i + 2) + n * 55)), duration: r.silent ? null : 16 }))) },
    // Store home pages only: demo content must not point at anyone's real release.
    platformLinks: { create: ([["BEATPORT", "https://www.beatport.com/"], ["SPOTIFY", "https://open.spotify.com/"], ["APPLE_MUSIC", "https://music.apple.com/"], ["SOUNDCLOUD", "https://soundcloud.com/"]] as [Platform, string][]).slice(0, r.silent ? 1 : 4).map(([platform, url]) => ({ platform, url })) },
  } });
}
console.log(`Demo content created: ${plan.length} releases, ${artists.length} artists.`);
await db.$disconnect();
