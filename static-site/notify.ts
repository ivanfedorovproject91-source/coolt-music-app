/**
 * Channel announcements in two steps so that a release is never posted twice:
 *   claim — records releases in content/announced.json (the workflow commits and pushes it);
 *   send  — posts only what was successfully claimed.
 * A message that fails after claiming is reported and not retried automatically.
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dueAnnouncements } from "./lib/announce";
import type { Catalog } from "./lib/content";

const read = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const catalog = read<Catalog>("content/catalog.json");
const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
const channel = catalog.site.telegramChannel;
const claimFile = process.env.CLAIM_FILE || ".announce.json";
const output = (count: number) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `count=${count}\n`); };

if (process.argv[2] === "claim") {
  if (!token || !channel) {
    console.log("Announcements are off: set the TELEGRAM_BOT_TOKEN secret and the channel name in the admin page.");
    output(0);
  } else {
    const announced = read<string[]>("content/announced.json");
    const slugs = dueAnnouncements(catalog, announced).map((r) => r.slug);
    if (slugs.length) writeFileSync("content/announced.json", `${JSON.stringify([...announced, ...slugs])}\n`);
    writeFileSync(claimFile, JSON.stringify(slugs));
    output(slugs.length);
    console.log(`Claimed: ${slugs.length}`);
  }
} else if (process.argv[2] === "send") {
  const pages = (process.env.PAGES_URL ?? "").replace(/\/+$/, "");
  const bot = process.env.TELEGRAM_BOT_USERNAME ?? "";
  for (const slug of read<string[]>(claimFile)) {
    const release = catalog.releases.find((r) => r.slug === slug)!;
    const artist = release.artistCredit || catalog.artists.find((a) => a.slug === release.artist)?.name || "";
    const url = /^[A-Za-z0-9_]{5,32}$/.test(bot) ? `https://t.me/${bot}?startapp=${slug}` : `${pages}/releases/${slug}`;
    let problem = "";
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ chat_id: `@${channel}`, text: `${artist} — ${release.title}\nOut now on COOLT.`, reply_markup: { inline_keyboard: [[{ text: "Open in COOLT", url }]] } }),
      });
      const body = (await res.json()) as { ok: boolean; description?: string };
      if (!body.ok) problem = body.description ?? "Bot API error";
    } catch (error) {
      problem = (error as Error).name; // never print the request URL, it contains the token
    }
    if (problem) { console.log(`::error::Announcement for ${slug} was not confirmed: ${problem}`); process.exitCode = 1; }
    else console.log(`Announced ${slug}`);
  }
} else {
  console.error("Usage: notify.ts claim|send");
  process.exit(1);
}
