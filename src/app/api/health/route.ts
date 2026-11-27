import { db } from "@/server/db";
import { json } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try { await db.$queryRaw`SELECT 1`; return json({ ok: true }); } catch { return json({ ok: false }, 503); }
}
