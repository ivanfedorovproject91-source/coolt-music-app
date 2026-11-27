import { handleUpdate, updateSchema } from "@/server/bot-update";
import { secretEquals } from "@/server/crypto";
import { env } from "@/server/env";
import { errorResponse, HttpError, json, readJson } from "@/server/http";

export async function POST(request: Request) {
  try {
    if (!secretEquals(request.headers.get("x-telegram-bot-api-secret-token"), env.webhookSecret)) throw new HttpError(401, "Unauthorized");
    const parsed = updateSchema.safeParse(await readJson(request));
    // Unknown update types are acknowledged so Telegram does not redeliver them.
    if (parsed.success) await handleUpdate(parsed.data);
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
