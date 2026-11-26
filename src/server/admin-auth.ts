import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { env } from "./env";

export const SESSION_COOKIE = "coolt_admin";
const SESSION_TTL_MS = 7 * 86_400_000;
export type Admin = { id: string; email: string };

export async function createSession(adminId: string) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.adminSession.create({ data: { tokenHash: sha256(token), adminId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "strict", path: "/", expires: expiresAt,
    // Plain-HTTP localhost is the only case where the cookie is not marked Secure.
    secure: env.isProduction && env.appUrl.startsWith("https://"),
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

export async function getAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.adminSession.findUnique({ where: { tokenHash: sha256(token) }, include: { admin: true } });
  if (!session || session.expiresAt < new Date()) return null;
  return { id: session.admin.id, email: session.admin.email };
}

/** Every admin page calls this itself; protection does not depend on a layout or proxy. */
export async function requireAdminPage(): Promise<Admin> {
  return (await getAdmin()) ?? redirect("/admin/login");
}
