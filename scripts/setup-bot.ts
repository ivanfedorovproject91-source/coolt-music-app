const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret, APP_URL } = process.env;
const url = APP_URL?.replace(/\/+$/, "");
if (!token || !secret || !url?.startsWith("https://")) {
  console.error("Set TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and an https APP_URL.");
  process.exit(1);
}
async function call(method: string, body: object) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json()) as { ok: boolean; description?: string };
  console.log(`${method}: ${data.ok ? "ok" : data.description}`);
  if (!data.ok) process.exitCode = 1;
}
await call("setWebhook", { url: `${url}/api/telegram/webhook`, secret_token: secret, allowed_updates: ["message", "callback_query", "my_chat_member"] });
await call("setMyCommands", { commands: [
  { command: "start", description: "Open COOLT" },
  { command: "subscribe", description: "Get release alerts" },
  { command: "unsubscribe", description: "Stop release alerts" },
] });
await call("setChatMenuButton", { menu_button: { type: "web_app", text: "COOLT", web_app: { url } } });
export {};
