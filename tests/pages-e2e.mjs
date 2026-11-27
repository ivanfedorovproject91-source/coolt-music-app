/**
 * Browser check of the GitHub Pages edition. GitHub's API is simulated in memory; the site is then
 * rebuilt from exactly what the admin page saved. Needs Playwright with Chromium and ffmpeg.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = path.resolve("test-artifacts/pages");
const BASE = "/coolt-music-app";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/content/media`, { recursive: true });
await sharp({ create: { width: 1000, height: 1200, channels: 3, background: "#2b2fd0" } }).png().toFile(`${OUT}/cover.png`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=220:duration=20", "-b:a", "96k", `${OUT}/preview.mp3`]);
const build = () => execFileSync("npm", ["run", "-s", "pages:build"], { stdio: "pipe", env: { ...process.env, CONTENT_DIR: `${OUT}/content`, PAGES_BASE_PATH: BASE } });

const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", mp3: "audio/mpeg", woff2: "font/woff2", txt: "text/plain" };
/** Mimics GitHub Pages: project sub-folder and extensionless URLs. */
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (!p.startsWith(BASE)) { res.writeHead(404).end(); return; }
  p = p.slice(BASE.length) || "/";
  const root = path.resolve(".pages-build/out");
  const file = [p.endsWith("/") ? `${p}index.html` : p, `${p}.html`].map((c) => path.join(root, c)).find((c) => c.startsWith(root) && existsSync(c) && statSync(c).isFile());
  const target = file ?? path.join(root, "404.html");
  const body = readFileSync(target);
  const headers = { "Content-Type": TYPES[target.split(".").pop()] ?? "application/octet-stream", "Accept-Ranges": "bytes" };
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
  if (file && range) {
    const start = Number(range[1]), end = range[2] ? Number(range[2]) : body.length - 1;
    res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${body.length}` }).end(body.subarray(start, end + 1));
  } else res.writeHead(file ? 200 : 404, headers).end(body);
});
await new Promise((r) => server.listen(3300, r));
const site = `http://localhost:3300${BASE}`;

const results = [], errors = [];
async function step(name, fn) {
  try { await fn(); results.push(true); console.log("PASS", name); }
  catch (e) { results.push(false); console.log("FAIL", name, "\n   ", e.message.split("\n").slice(0, 8).join("\n    ")); }
}
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
async function context(options) {
  const ctx = await browser.newContext(options);
  await ctx.route("https://telegram.org/**", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await ctx.addInitScript(() => { window.__audios = []; const N = window.Audio; window.Audio = function () { const a = new N(); window.__audios.push(a); return a; }; });
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(`${p.url()}: ${e.message}`)));
  return ctx;
}

// ---- empty catalogue, exactly as committed
// A fixture, not the live content: the label's real catalogue must not affect the tests.
cpSync("tests/fixtures/empty-catalog.json", `${OUT}/content/catalog.json`);
build();
const phone = await context({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const user = await phone.newPage();
await step("empty catalogue renders with logo and label links", async () => {
  await user.goto(`${site}/`); await user.waitForLoadState("networkidle");
  await user.getByText("The COOLT catalogue is coming").waitFor();
  assert.equal(await user.getByRole("link", { name: "Beatport" }).count(), 1);
  assert.equal(await user.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).length), 0);
  await user.screenshot({ path: `${OUT}/empty-home.png` });
  for (const p of ["/releases", "/artists", "/about"]) { const res = await user.goto(site + p); assert.equal(res.status(), 200, p); }
});

// ---- admin against a simulated GitHub API
const repo = { catalog: readFileSync("tests/fixtures/empty-catalog.json"), sha: 1, files: new Map() };
const desk = await context({ viewport: { width: 1100, height: 900 } });
let telegramRequestedByAdmin = false;
await desk.route("https://api.github.com/**", async (route) => {
  const req = route.request(), url = new URL(req.url());
  const reply = (status, body) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(body) });
  if (req.method() === "OPTIONS") return reply(204, {});
  if (req.headers().authorization !== "Bearer good-test-key") return reply(401, {});
  const file = url.pathname.split("/contents/")[1];
  if (req.method() === "GET") return reply(200, { content: repo.catalog.toString("base64"), sha: String(repo.sha) });
  const body = req.postDataJSON();
  const bytes = Buffer.from(body.content, "base64");
  if (file === "content/catalog.json") {
    if (body.sha !== String(repo.sha)) return reply(409, {});
    repo.catalog = bytes; repo.sha++;
  } else repo.files.set(file, bytes);
  return reply(200, { content: { sha: String(repo.sha) } });
});
await desk.route("https://raw.githubusercontent.com/**", (r) => { const f = repo.files.get(r.request().url().split("/main/")[1]); return f ? r.fulfill({ body: f }) : r.fulfill({ status: 404 }); });
const admin = await desk.newPage();
admin.on("request", (r) => { if (r.url().includes("telegram")) telegramRequestedByAdmin = true; });
const saved = () => JSON.parse(repo.catalog.toString());
const savedOk = () => admin.getByText("Сохранено. Приложение обновится").first().waitFor();

await step("admin rejects a wrong key and loads no third-party Telegram script", async () => {
  await admin.goto(`${site}/admin`); await admin.waitForLoadState("networkidle");
  await admin.locator('input[name="key"]').fill("bad");
  await admin.getByRole("button", { name: "Войти" }).click();
  await admin.getByText("Ключ не подходит").waitFor();
  await admin.locator('input[name="key"]').fill("good-test-key");
  await admin.getByRole("button", { name: "Войти" }).click();
  await admin.getByText("Репозиторий открытый").waitFor();
  assert.equal(telegramRequestedByAdmin, false);
  assert.equal(await admin.evaluate(() => localStorage.length), 0);
});
await step("admin creates an artist", async () => {
  await admin.getByRole("button", { name: "Артисты", exact: true }).click();
  await admin.getByRole("button", { name: "Новый артист" }).click();
  await admin.locator('input[name="name"]').fill("Pages Test Artist");
  await admin.getByRole("button", { name: "Сохранить" }).click();
  await savedOk();
  assert.equal(saved().artists[0].slug, "pages-test-artist");
});
await step("admin creates a release with uploads, validation and preview", async () => {
  await admin.getByRole("button", { name: "Релизы", exact: true }).click();
  await admin.getByRole("button", { name: "Новый релиз" }).click();
  await admin.locator('input[name="title"]').fill("Pages Signal");
  await admin.locator('select[name="status"]').selectOption("RELEASED");
  await admin.getByRole("button", { name: "Сохранить" }).click();
  await admin.getByText(/нужна дата релиза/).first().waitFor();
  assert.equal(saved().releases.length, 0);
  await admin.getByTestId("upload-covers").waitFor();
  await admin.locator('input[name="releaseLocal"]').fill("2099-01-15T10:00");
  await admin.locator('input[name="genre"]').fill("Techno");
  await admin.locator('input[name="catalogNumber"]').fill("TEST-1");
  await admin.getByTestId("upload-covers").setInputFiles(`${OUT}/cover.png`);
  await admin.getByText("Заменить обложку").waitFor();
  await admin.getByLabel("Название трека 1").fill("First Wave");
  await admin.getByTestId("upload-previews").setInputFiles(`${OUT}/preview.mp3`);
  await admin.getByText("Заменить превью").waitFor();
  await admin.getByRole("button", { name: "Добавить трек" }).click();
  await admin.getByLabel("Название трека 2").fill("Second Wave");
  await admin.getByTestId("upload-previews").nth(1).setInputFiles(`${OUT}/preview.mp3`);
  await admin.getByText("Заменить превью").nth(1).waitFor();
  await admin.getByLabel("Ссылка Beatport").fill("https://www.beatport.com/release/test/1");
  await admin.getByRole("button", { name: "Сохранить" }).click();
  await admin.getByText("Это время ещё не наступило").first().waitFor();
  assert.equal(saved().releases.length, 0);
  await admin.locator('input[name="releaseLocal"]').fill("2026-01-15T10:00");
  await admin.getByRole("button", { name: "Предпросмотр" }).click();
  await admin.getByRole("link", { name: "Buy on Beatport" }).waitFor();
  await admin.getByRole("button", { name: "Вернуться к редактированию" }).click();
  assert.equal(await admin.locator('input[name="title"]').inputValue(), "Pages Signal");
  await admin.getByRole("button", { name: "Сохранить" }).click();
  await savedOk();
  const r = saved().releases[0];
  assert.equal(r.tracks[0].duration, 20);
  assert.match(r.cover, /^covers\/.+\.jpg$/);
  const meta = await sharp(repo.files.get(`content/media/${r.cover}`)).metadata();
  assert.equal(meta.width, meta.height);
});
await step("admin reports a conflicting change instead of overwriting it", async () => {
  repo.sha++;
  await admin.getByRole("button", { name: "О лейбле" }).click();
  await admin.getByRole("button", { name: "Сохранить" }).click();
  await admin.getByText("Каталог изменился в другом месте").waitFor();
  await admin.screenshot({ path: `${OUT}/admin.png` });
});

// ---- rebuild from what the admin saved
writeFileSync(`${OUT}/content/catalog.json`, repo.catalog);
for (const [file, bytes] of repo.files) { const to = `${OUT}/${file}`; mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, bytes); }
build();
await step("published release: home, page, player, navigation", async () => {
  await user.goto(`${site}/`); await user.waitForLoadState("networkidle");
  await user.getByRole("link", { name: "View release" }).click();
  await user.waitForURL(/releases\/pages-signal$/);
  const panel = user.getByRole("region", { name: "Preview player" });
  await panel.getByRole("button", { name: "Play", exact: true }).click();
  await user.waitForFunction(() => window.__audios.some((a) => !a.paused && a.currentTime > 1));
  await panel.getByRole("slider", { name: "Seek" }).fill("10");
  await user.waitForFunction(() => window.__audios.some((a) => a.currentTime >= 10));
  await user.screenshot({ path: `${OUT}/release.png` });
  await panel.getByRole("button", { name: "Next track" }).click();
  await panel.getByText("Second Wave").waitFor();
  await user.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Releases" }).click();
  await user.getByTestId("mini-player").waitFor();
  await user.waitForFunction(() => window.__audios.filter((a) => !a.paused).length === 1);
});
await step("search and filters work without a server; direct links open", async () => {
  await user.goto(`${site}/releases`); await user.waitForLoadState("networkidle");
  await user.getByRole("searchbox").fill("second wave");
  await user.waitForURL(/q=second/); await user.getByRole("heading", { name: "Pages Signal" }).waitFor();
  await user.getByRole("searchbox").fill("nothing-here");
  await user.getByText("Nothing matches").waitFor();
  await user.goto(`${site}/releases?genre=techno&year=2026`);
  await user.getByRole("heading", { name: "Pages Signal" }).waitFor();
  assert.equal((await user.goto(`${site}/artists/pages-test-artist`)).status(), 200);
  await user.getByRole("heading", { name: "Pages Test Artist" }).waitFor();
});
await step("inside Telegram: start link, BackButton, MainButton", async () => {
  const ctx = await context({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    const log = (window.__tg = { back: false, main: false, opened: [] });
    let back, main; window.__back = () => back?.(); window.__main = () => main?.();
    window.Telegram = { WebApp: { initData: "stub", initDataUnsafe: { start_param: "pages-signal" }, ready() {}, expand() {}, isVersionAtLeast: () => true, setHeaderColor() {}, setBackgroundColor() {}, openLink: (u) => log.opened.push(u), requestWriteAccess() {},
      BackButton: { show: () => (log.back = true), hide: () => (log.back = false), onClick: (f) => (back = f), offClick: () => (back = null) },
      MainButton: { setParams() {}, show: () => (log.main = true), hide: () => (log.main = false), onClick: (f) => (main = f), offClick: () => (main = null) } } };
  });
  const page = await ctx.newPage();
  await page.goto(`${site}/`);
  await page.waitForURL(/releases\/pages-signal$/);
  await page.waitForFunction(() => window.__tg.back && window.__tg.main);
  await page.evaluate(() => window.__main());
  assert.deepEqual(await page.evaluate(() => window.__tg.opened), ["https://www.beatport.com/release/test/1"]);
  await page.evaluate(() => window.__back());
  await page.waitForURL((u) => u.pathname === `${BASE}` || u.pathname === `${BASE}/`);
  await page.waitForFunction(() => !window.__tg.main && !window.__tg.back);
  await ctx.close();
});
await step("no horizontal overflow at 320px", async () => {
  const ctx = await context({ viewport: { width: 320, height: 568 } });
  const page = await ctx.newPage(), bad = [];
  for (const p of ["/", "/releases", "/releases/pages-signal", "/artists", "/artists/pages-test-artist", "/about", "/admin"]) {
    await page.goto(site + p); await page.waitForLoadState("networkidle");
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > 320) bad.push(`${p} ${width}px`);
  }
  assert.deepEqual(bad, []); await ctx.close();
});
await step("no uncaught browser errors", async () => assert.deepEqual(errors, []));

await browser.close(); server.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
