import { destroySession } from "@/server/admin-auth";
import { adminRoute, json } from "@/server/http";

export const POST = adminRoute(async () => { await destroySession(); return json({ ok: true }); });
