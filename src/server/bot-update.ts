import "server-only";
import { z } from "zod";
import { db } from "./db";
import { callBot, webAppButton, type BotCall } from "./telegram-bot";

export const updateSchema = z.object({
  message: z.object({
    text: z.string().optional(),
    chat: z.object({ id: z.number(), type: z.string() }),
    from: z.object({ id: z.number(), first_name: z.string().optional(), username: z.string().optional(), language_code: z.string().optional(), is_bot: z.boolean().optional() }).optional(),
  }).optional(),
  callback_query: z.object({
    id: z.string(), data: z.string().optional(),
    from: z.object({ id: z.number(), first_name: z.string().optional(), username: z.string().optional(), language_code: z.string().optional() }),
  }).optional(),
  my_chat_member: z.object({ chat: z.object({ id: z.number(), type: z.string() }), new_chat_member: z.object({ status: z.string() }) }).optional(),
});

type From = { id: number; first_name?: string; username?: string; language_code?: string };

function upsertUser(from: From, flags: { canMessage?: boolean; notificationsEnabled?: boolean }) {
  const profile = { username: from.username ?? null, firstName: from.first_name ?? null, languageCode: from.language_code ?? null };
  return db.user.upsert({ where: { telegramId: BigInt(from.id) }, create: { telegramId: BigInt(from.id), ...profile, ...flags }, update: { ...profile, ...flags } });
}

/** The bot only replies to what the user sends it in a private chat. */
export async function handleUpdate(update: z.infer<typeof updateSchema>, send: BotCall = callBot) {
  const { message, callback_query: callback, my_chat_member: member } = update;
  if (member?.chat.type === "private" && ["kicked", "left"].includes(member.new_chat_member.status)) {
    await db.user.updateMany({ where: { telegramId: BigInt(member.chat.id) }, data: { canMessage: false, notificationsEnabled: false } });
    return;
  }
  if (callback?.data === "subscribe") {
    await upsertUser(callback.from, { canMessage: true, notificationsEnabled: true });
    await send("answerCallbackQuery", { callback_query_id: callback.id, text: "Release alerts are on." });
    await send("sendMessage", { chat_id: callback.from.id, text: "Release alerts are on. Send /unsubscribe to stop them." });
    return;
  }
  if (!message?.from || message.from.is_bot || message.chat.type !== "private") return;
  const command = message.text?.trim().split(/[\s@]/)[0]?.toLowerCase();
  const chat_id = message.chat.id;
  const open = webAppButton("OPEN COOLT");

  if (command === "/subscribe") {
    await upsertUser(message.from, { canMessage: true, notificationsEnabled: true });
    await send("sendMessage", { chat_id, text: "Release alerts are on. You will get one message per new COOLT release. Send /unsubscribe to stop." });
  } else if (command === "/unsubscribe" || command === "/stop") {
    await upsertUser(message.from, { canMessage: true, notificationsEnabled: false });
    await send("sendMessage", { chat_id, text: "Release alerts are off. Send /subscribe to turn them back on." });
  } else {
    await upsertUser(message.from, { canMessage: true });
    await send("sendMessage", {
      chat_id,
      text: "Welcome to COOLT.\nNew releases, previews, artists and the full label catalogue.",
      reply_markup: { inline_keyboard: [...(open ? [[open]] : []), [{ text: "Get release alerts", callback_data: "subscribe" }]] },
    });
  }
}
