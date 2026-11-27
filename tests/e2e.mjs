/**
 * End-to-end check against a running production server (`npm run build && npm start`).
 * Needs Playwright with Chromium, ffmpeg, an admin account and the same env as the server:
 * E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD, CRON_SECRET, TELEGRAM_BOT_TOKEN (any fake test value).
 * Use a disposable database: the run creates records.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const { E2E_ADMIN_EMAIL: email, E2E_ADMIN_PASSWORD: password, CRON_SECRET: cron, TELEGRAM_BOT_TOKEN: botToken } = process.env;
const OUT = "test-artifacts";
mkdirSync(OUT, { recursive: true });
await sharp({ create: { width: 1200, height: 1200, channels: 3, background: "#2b2fd0" } }).png().toFile(`${OUT}/cover.png`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=220:duration=20", "-b:a", "96k", `${OUT}/preview.mp3`]);
writeFileSync(`${OUT}/fake.mp3`, "<script>alert(1)</script> definitely not audio");

const results = [];
async function step(name, fn) {
  try { await fn(); results.push([true, name]); console.log("PASS", name); }
  catch (e) { results.push([false, name]); console.log("FAIL", name, "\n   ", e.message.split("\n").slice(0, 6).join("\n    ")); }
}
const stamp = Date.now().toString(36);
const artistName = `E2E Artist ${stamp}`, title = `E2E Signal ${stamp}`, slug = `e2e-signal-${stamp}`;
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const pageErrors = [];
async function context(options = {}) {
  const ctx = await browser.newContext(options);
  // The real Telegram SDK is not needed (and may be unreachable) in tests.
  await ctx.route("https://telegram.org/**", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await ctx.addInitScript(() => {
    window.__audios = [];
    const Native = window.Audio;
    window.Audio = function () { const a = new Native(); window.__audios.push(a); return a; };
  });
  ctx.on("page", (p) => p.on("pageerror", (e) => pageErrors.push(`${p.url()}: ${e.message}`)));
  return ctx;
}
const desktop = await context({ viewport: { width: 1280, height: 900 } });
const admin = await desktop.newPage();
const mobile = await context({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const user = await mobile.newPage();
let releaseId;

await step("admin pages and APIs are protected", async () => {
  for (const path of ["/admin", "/admin/releases/new", "/admin/settings", "/admin/log"]) {
    await admin.goto(BASE + path);
    assert.match(admin.url(), /\/admin\/login$/, path);
  }
  for (const [method, path] of [["POST", "/api/admin/releases"], ["POST", "/api/admin/upload"], ["PUT", "/api/admin/settings"], ["DELETE", "/api/admin/releases/x"]]) {
    const res = await fetch(BASE + path, { method, headers: { Origin: BASE } });
    assert.equal(res.status, 401, path);
  }
  const foreign = await fetch(`${BASE}/api/admin/releases`, { method: "POST", headers: { Origin: "https://evil.example" } });
  assert.equal(foreign.status, 403);
  assert.equal((await fetch(`${BASE}/api/admin/import/template`)).status, 401);
});

await step("cron and webhook reject missing secrets; demo auth is off in production", async () => {
  assert.equal((await fetch(`${BASE}/api/cron/tick`)).status, 401);
  assert.equal((await fetch(`${BASE}/api/telegram/webhook`, { method: "POST", body: "{}" })).status, 401);
  assert.equal((await fetch(`${BASE}/api/telegram/me`, { headers: { Authorization: "demo" } })).status, 401);
  assert.equal((await fetch(`${BASE}/api/telegram/me`, { headers: { Authorization: "tma user=%7B%22id%22%3A1%7D&hash=00" } })).status, 401);
});

await step("admin login rejects a wrong password and accepts the right one", async () => {
  await admin.goto(`${BASE}/admin/login`);
  await admin.waitForLoadState("networkidle");
  await admin.fill('input[name="email"]', email);
  await admin.fill('input[name="password"]', "definitely-wrong");
  await admin.click("button:has-text('Войти')");
  await admin.getByText("Неверный email или пароль").waitFor();
  await admin.fill('input[name="password"]', password);
  await admin.click("button:has-text('Войти')");
  await admin.waitForURL(/\/admin$/);
  const cookie = (await desktop.cookies()).find((c) => c.name === "coolt_admin");
  assert.ok(cookie.httpOnly && cookie.sameSite === "Strict");
});

await step("create artist and genre", async () => {
  await admin.goto(`${BASE}/admin/artists/new`);
  await admin.waitForLoadState("networkidle");
  await admin.fill('input[name="name"]', artistName);
  await admin.click("button:has-text('Сохранить')");
  await admin.waitForURL(/\/admin\/artists$/);
  await admin.getByText(artistName).waitFor();
  await admin.goto(`${BASE}/admin/genres`);
  await admin.waitForLoadState("networkidle");
  await admin.getByLabel("Новый жанр").fill(`E2E Genre ${stamp}`);
  await admin.click("button:has-text('Добавить')");
  await admin.getByText(`E2E Genre ${stamp}`).waitFor();
});

await step("create draft release with cover and audio upload; fake audio is rejected", async () => {
  await admin.goto(`${BASE}/admin/releases/new`);
  await admin.waitForLoadState("networkidle");
  await admin.fill('input[name="title"]', title);
  await admin.selectOption('select[name="artistId"]', { label: artistName });
  await admin.selectOption('select[name="genreId"]', { label: `E2E Genre ${stamp}` });
  await admin.fill('input[name="catalogNumber"]', `E2E-${stamp}`);
  await admin.setInputFiles('[data-testid="upload-cover"]', `${OUT}/cover.png`);
  await admin.getByText("Заменить обложку").waitFor();
  await admin.getByLabel("Название трека 1").fill("First Wave");
  await admin.setInputFiles('[data-testid="upload-preview"]', `${OUT}/fake.mp3`);
  await admin.getByText(/Поддерживаются MP3|повреждён/).waitFor();
  await admin.setInputFiles('[data-testid="upload-preview"]', `${OUT}/preview.mp3`);
  await admin.getByText("превью 0:20").waitFor();
  await admin.click("button:has-text('Добавить трек')");
  await admin.getByLabel("Название трека 2").fill("Second Wave");
  await admin.locator('[data-testid="upload-preview"]').nth(1).setInputFiles(`${OUT}/preview.mp3`);
  await admin.getByText("превью 0:20").nth(1).waitFor();
  await admin.getByLabel("Ссылка Beatport").fill("https://evil.example/x");
  await admin.getByText("должна вести на beatport.com").waitFor();
  await admin.getByLabel("Ссылка Beatport").fill("https://www.beatport.com/release/e2e-test/1");
  await admin.click("button:has-text('Сохранить'):not(:has-text('посмотреть'))");
  await admin.waitForURL(/\/admin\/releases\/(?!new)[a-z0-9]+$/);
  releaseId = admin.url().split("/").pop();
  assert.equal((await fetch(`${BASE}/releases/${slug}`)).status < 500, true);
  await user.goto(`${BASE}/releases/${slug}`);
  await user.getByText("Page not found").waitFor();
});

await step("edit release and preview it before publication", async () => {
  await admin.waitForLoadState("networkidle");
  await admin.locator("textarea").first().fill("Edited description from e2e.");
  await admin.click("button:has-text('Сохранить и посмотреть')");
  await admin.waitForURL(/\/preview$/);
  await admin.getByText("Edited description from e2e.").waitFor();
  await admin.getByRole("link", { name: "Buy on Beatport" }).waitFor();
  await admin.screenshot({ path: `${OUT}/admin-preview.png` });
});

await step("Scheduled stays hidden until its time, then becomes Released", async () => {
  await admin.goto(`${BASE}/admin/releases/${releaseId}`);
  await admin.waitForLoadState("networkidle");
  let when = new Date(Date.now() + 60_000);
  if (when.getTime() - Date.now() < 30_000) when = new Date(Date.now() + 120_000);
  const warsaw = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(Math.ceil(when.getTime() / 60_000) * 60_000)).replace(" ", "T");
  await admin.selectOption('select[name="status"]', "SCHEDULED");
  await admin.fill('input[name="releaseLocal"]', warsaw);
  await admin.click("button:has-text('Сохранить'):not(:has-text('посмотреть'))");
  await admin.getByRole("status").filter({ hasText: "Сохранено" }).waitFor();
  await user.goto(`${BASE}/releases/${slug}`);
  await user.waitForLoadState("networkidle");
  // Wait for streaming to finish, then require exactly one copy on the page.
  await user.getByRole("article").getByText("Previews and store links appear on release.").waitFor();
  assert.equal(await user.getByText("Previews and store links appear on release.").count(), 1);
  assert.equal(await user.getByRole("link", { name: "Buy on Beatport" }).count(), 0);
  const tick = () => fetch(`${BASE}/api/cron/tick`, { method: "POST", headers: { Authorization: `Bearer ${cron}` } }).then((r) => r.json());
  assert.equal((await tick()).published, 0);
  const wait = Math.ceil(when.getTime() / 60_000) * 60_000 - Date.now() + 1500;
  await new Promise((r) => setTimeout(r, wait));
  assert.equal((await tick()).published, 1);
  assert.equal((await tick()).published, 0);
  await admin.goto(`${BASE}/admin/releases/${releaseId}`);
  assert.equal(await admin.locator('select[name="status"]').inputValue(), "RELEASED");
  await admin.goto(`${BASE}/admin/notifications`);
  assert.equal(await admin.getByRole("listitem").filter({ hasText: title }).count(), 1);
});

const playing = () => user.evaluate(() => window.__audios.filter((a) => !a.paused).length);
const time = () => user.evaluate(() => window.__audios.find((a) => !a.paused)?.currentTime ?? -1);

await step("audio player: play, progress, seek, next, pause, persists across navigation", async () => {
  await user.goto(`${BASE}/releases/${slug}`);
  await user.waitForLoadState("networkidle");
  const panel = user.getByRole("region", { name: "Preview player" });
  await panel.getByRole("button", { name: "Play", exact: true }).click();
  await user.waitForFunction(() => window.__audios[0]?.currentTime > 1);
  assert.equal(await panel.getByTestId("player-duration").textContent(), "0:20");
  await panel.getByRole("slider", { name: "Seek" }).fill("10");
  await user.waitForFunction(() => window.__audios[0].currentTime >= 10);
  await panel.getByRole("button", { name: "Next track" }).click();
  await panel.getByText("Second Wave").waitFor();
  await user.waitForFunction(() => !window.__audios[0].paused && window.__audios[0].currentTime > 0.3 && window.__audios[0].currentTime < 8);
  await panel.getByRole("button", { name: "Previous track" }).click();
  await panel.getByText("First Wave").waitFor();
  await user.waitForFunction(() => !window.__audios[0].paused && window.__audios[0].currentTime > 0.3);
  await user.screenshot({ path: `${OUT}/release-playing.png` });
  const before = await time();
  await user.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Releases" }).click();
  await user.getByTestId("mini-player").waitFor();
  await user.waitForTimeout(1200);
  assert.ok((await time()) > before, "audio kept playing");
  assert.equal(await playing(), 1);
  assert.equal(await user.evaluate(() => window.__audios.length), 1, "a single audio element");
  await user.getByTestId("mini-player").getByRole("button", { name: "Pause" }).click();
  await user.waitForFunction(() => window.__audios[0].paused);
});

await step("audio failure shows a clear message", async () => {
  const page = await mobile.newPage();
  await page.route("**/media/previews/**", (r) => r.abort());
  await page.goto(`${BASE}/releases/${slug}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("region", { name: "Preview player" }).getByRole("button", { name: "Play", exact: true }).click();
  await page.getByText("This preview could not be loaded").waitFor();
  await page.close();
});

await step("media supports byte ranges and blocks traversal", async () => {
  const html = await (await fetch(`${BASE}/releases/${slug}`)).text();
  const path = html.match(/\/media\/previews\/[a-f0-9-]+\.mp3/)[0];
  const res = await fetch(BASE + path, { headers: { Range: "bytes=0-99" } });
  assert.equal(res.status, 206);
  assert.equal((await res.arrayBuffer()).byteLength, 100);
  assert.equal((await fetch(`${BASE}${path}`, { headers: { Range: "bytes=99999999-" } })).status, 416);
  assert.equal((await fetch(`${BASE}/media/%2e%2e%2f%2e%2e%2f.env`)).status, 404);
});

await step("catalogue search, filters and empty result", async () => {
  await user.goto(`${BASE}/releases`);
  await user.waitForLoadState("networkidle");
  await user.getByRole("searchbox").fill(title);
  await user.waitForURL(/q=E2E/);
  await user.getByRole("heading", { name: title }).waitFor();
  await user.getByRole("searchbox").fill(artistName);
  await user.getByRole("heading", { name: title }).waitFor();
  await user.getByLabel("Genre").selectOption({ label: `E2E Genre ${stamp}` });
  await user.waitForURL(/genre=/);
  await user.getByRole("button", { name: "Upcoming" }).click();
  await user.getByText("Nothing matches").waitFor();
  await user.goto(`${BASE}/releases?year=1999`);
  await user.getByText("Nothing matches").waitFor();
});

await step("broken artwork falls back to the placeholder", async () => {
  const page = await mobile.newPage();
  await page.route("**/media/covers/**", (r) => r.abort());
  await page.goto(`${BASE}/releases/${slug}`);
  await page.getByRole("img", { name: `${title} cover (no artwork)` }).waitFor();
  await page.close();
});

await step("Telegram Mini App (stubbed SDK, really signed initData): BackButton, MainButton, links, alerts", async () => {
  const fields = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id: 900000 + (Date.now() % 90000), first_name: "Tester" }) };
  const check = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const hash = createHmac("sha256", createHmac("sha256", "WebAppData").update(botToken).digest()).update(check).digest("hex");
  const initData = new URLSearchParams({ ...fields, hash }).toString();
  const ctx = await context({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((data) => {
    const log = (window.__tg = { back: false, main: false, mainText: "", opened: [], asked: 0 });
    let backCb, mainCb;
    window.__back = () => backCb?.();
    window.__main = () => mainCb?.();
    window.Telegram = { WebApp: {
      initData: data, initDataUnsafe: {}, ready() {}, expand() {}, isVersionAtLeast: () => true, setHeaderColor() {}, setBackgroundColor() {},
      openLink: (u) => log.opened.push(u), requestWriteAccess: (cb) => { log.asked++; cb(true); },
      BackButton: { show: () => (log.back = true), hide: () => (log.back = false), onClick: (f) => (backCb = f), offClick: () => (backCb = null) },
      MainButton: { setParams: (p) => (log.mainText = p.text), show: () => (log.main = true), hide: () => (log.main = false), onClick: (f) => (mainCb = f), offClick: () => (mainCb = null) },
    } };
  }, initData);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`);
  await page.waitForLoadState("networkidle");
  assert.equal(await page.evaluate(() => window.__tg.back), false);
  await page.getByRole("button", { name: "Notify me" }).click();
  await page.getByRole("button", { name: "Turn off alerts" }).waitFor();
  assert.equal(await page.evaluate(() => window.__tg.asked), 1);
  await page.getByRole("link", { name: "Catalogue", exact: true }).click();
  await page.waitForURL(/\/releases$/);
  await page.getByRole("heading", { name: title }).first().click();
  await page.waitForURL(new RegExp(slug));
  await page.waitForFunction(() => window.__tg.back && window.__tg.main);
  assert.equal(await page.evaluate(() => window.__tg.mainText), "BUY ON BEATPORT");
  await page.evaluate(() => window.__main());
  await page.getByRole("link", { name: "Buy on Beatport" }).click();
  assert.deepEqual(await page.evaluate(() => window.__tg.opened), Array(2).fill("https://www.beatport.com/release/e2e-test/1"));
  await page.evaluate(() => window.__back());
  await page.waitForURL(/\/releases$/);
  await page.waitForFunction(() => !window.__tg.main);
  await page.evaluate(() => window.__back());
  await page.waitForURL((u) => u.pathname === "/");
  await page.waitForFunction(() => !window.__tg.back);
  await ctx.close();
});

await step("browser outside Telegram gets no alert controls in production", async () => {
  await user.goto(`${BASE}/about`);
  await user.getByText("Open COOLT in Telegram").waitFor({ timeout: 10_000 });
  assert.equal(await user.getByRole("link", { name: "Beatport" }).count(), 1);
});

await step("no horizontal overflow at 320px (app and admin)", async () => {
  const narrow = await context({ viewport: { width: 320, height: 568 } });
  const page = await narrow.newPage();
  await narrow.addCookies(await desktop.cookies());
  const paths = ["/", "/releases", `/releases/${slug}`, "/releases/demo-a-very-long-demo-release-title-to-check-wrapping", "/artists", "/artists/demo-artist-north", "/about", "/nope",
    "/admin", "/admin/releases/new", `/admin/releases/${releaseId}`, "/admin/artists", "/admin/notifications", "/admin/integrations", "/admin/settings", "/admin/log", "/admin/genres"];
  const bad = [];
  for (const path of paths) {
    const res = await page.goto(BASE + path);
    if (path !== "/nope" && res.status() >= 400) bad.push(`${path} status ${res.status()}`);
    await page.waitForLoadState("networkidle");
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > 320) bad.push(`${path} is ${width}px`);
  }
  assert.deepEqual(bad, []);
  await narrow.close();
});

await step("CSV import: dry run, then drafts", async () => {
  writeFileSync(`${OUT}/import.csv`, `catalogNumber,title,artist,releaseDate,tracks\nIMP-${stamp},Imported ${stamp},${artistName},2030-01-01,One|Two\n`);
  await admin.goto(`${BASE}/admin/integrations`);
  await admin.waitForLoadState("networkidle");
  await admin.setInputFiles('[data-testid="import-file"]', `${OUT}/import.csv`);
  await admin.getByRole("button", { name: "Создать черновики: 1" }).click();
  await admin.getByText("создан черновик").waitFor();
});

await step("screenshots", async () => {
  const shots = await context({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await shots.newPage();
  for (const [name, path] of [["home", "/"], ["releases", "/releases"], ["release", "/releases/demo-night-transit"], ["about", "/about"], ["artist", "/artists/demo-artist-north"]]) {
    await page.goto(BASE + path);
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${OUT}/${name}.png` });
    if (name === "home") await page.screenshot({ path: `${OUT}/home-full.png`, fullPage: true });
  }
  await shots.close();
  await admin.goto(`${BASE}/admin/releases/${releaseId}`);
  await admin.waitForLoadState("networkidle");
  await admin.screenshot({ path: `${OUT}/admin-editor.png` });
});

await step("logout ends the session; delete works", async () => {
  await admin.goto(`${BASE}/admin/releases/${releaseId}`);
  await admin.waitForLoadState("networkidle");
  admin.once("dialog", (d) => d.accept());
  await admin.click("button:has-text('Удалить релиз')");
  await admin.waitForURL(/\/admin$/);
  await admin.waitForLoadState("networkidle");
  await admin.getByRole("complementary").getByRole("button", { name: "Выйти" }).filter({ visible: true }).click();
  await admin.waitForURL(/login/);
  await admin.goto(`${BASE}/admin`);
  assert.match(admin.url(), /login/);
});

await step("no uncaught browser errors", async () => assert.deepEqual(pageErrors, []));
await browser.close();
const failed = results.filter(([ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
