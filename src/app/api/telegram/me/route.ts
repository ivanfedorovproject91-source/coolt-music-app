import { z } from "zod";
import { db } from "@/server/db";
import { errorResponse, json, readJson } from "@/server/http";
import { requireTelegramUser } from "@/server/telegram-user";

const view = (u: { telegramId: bigint; firstName: string | null; notificationsEnabled: boolean; canMessage: boolean; isDemo: boolean }) => ({
  telegramId: u.telegramId.toString(), firstName: u.firstName, notificationsEnabled: u.notificationsEnabled, canMessage: u.canMessage, isDemo: u.isDemo,
});

export async function GET(request: Request) {
  try { return json(view(await requireTelegramUser(request))); } catch (error) { return errorResponse(error); }
}

/** `writeAccessGranted` reports the result of Telegram's requestWriteAccess prompt. */
const schema = z.object({ notificationsEnabled: z.boolean(), writeAccessGranted: z.boolean().optional() });

export async function PATCH(request: Request) {
  try {
    const user = await requireTelegramUser(request);
    const body = schema.parse(await readJson(request, 500));
    const canMessage = user.canMessage || body.writeAccessGranted === true;
    if (body.notificationsEnabled && !canMessage) return json({ error: "Allow the bot to message you first.", needsWriteAccess: true }, 409);
    return json(view(await db.user.update({ where: { id: user.id }, data: { notificationsEnabled: body.notificationsEnabled, canMessage } })));
  } catch (error) {
    return errorResponse(error);
  }
}
