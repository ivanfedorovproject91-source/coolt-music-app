import { z } from "zod";
import { createSession } from "@/server/admin-auth";
import { audit } from "@/server/audit";
import { hashPassword, verifyPassword } from "@/server/crypto";
import { db } from "@/server/db";
import { assertSameOrigin, errorResponse, HttpError, json, readJson } from "@/server/http";
import { clientIp, rateLimit } from "@/server/rate-limit";

const schema = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200) });
let dummyHash: Promise<string> | undefined;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const { email, password } = schema.parse(await readJson(request, 2000));
    const limits = await Promise.all([
      rateLimit(`login:ip:${clientIp(request.headers)}`, 20, 900),
      rateLimit(`login:email:${email}`, 8, 900),
    ]);
    const blocked = limits.find((l) => !l.ok);
    if (blocked) throw new HttpError(429, "Слишком много попыток входа. Попробуйте позже.", { "Retry-After": String(blocked.retryAfter) });
    const admin = await db.adminUser.findUnique({ where: { email } });
    // Always run scrypt so response time does not reveal whether the account exists.
    const valid = await verifyPassword(password, admin?.passwordHash ?? (await (dummyHash ??= hashPassword("dummy-password"))));
    if (!admin || !valid) throw new HttpError(401, "Неверный email или пароль");
    await createSession(admin.id);
    await audit(admin.email, "admin.login", "AdminUser", admin.id);
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
