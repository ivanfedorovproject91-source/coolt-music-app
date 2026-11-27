/** Calls the protected tick endpoint on an interval. Run next to the app on any long-running host. */
const url = `${(process.env.WORKER_TARGET_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "")}/api/cron/tick`;
const interval = Math.max(10, Number(process.env.WORKER_INTERVAL_SECONDS) || 60) * 1000;
if (!process.env.CRON_SECRET) { console.error("CRON_SECRET is not set"); process.exit(1); }

for (;;) {
  try {
    const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }, signal: AbortSignal.timeout(90_000) });
    const text = await res.text();
    if (!res.ok || !text.includes('"published":0')) console.log(new Date().toISOString(), res.status, text);
  } catch (error) {
    console.error(new Date().toISOString(), (error as Error).message);
  }
  await new Promise((r) => setTimeout(r, interval));
}
export {};
