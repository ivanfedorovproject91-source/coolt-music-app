import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { getAdmin, type Admin } from "./admin-auth";
import { env } from "./env";
import { rateLimit } from "./rate-limit";

export class HttpError extends Error {
  constructor(public status: number, message: string, public headers?: Record<string, string>) { super(message); }
}

export const json = (data: unknown, status = 200, headers?: Record<string, string>) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status, error.headers);
  if (error instanceof ZodError) {
    const issues = error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return json({ error: issues[0]?.message ?? "Проверьте данные", issues }, 422);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return json({ error: "Такое значение уже используется (slug, каталожный номер или название)" }, 409);
    if (error.code === "P2025") return json({ error: "Запись не найдена" }, 404);
    if (error.code === "P2003") return json({ error: "Запись связана с другими данными" }, 409);
  }
  console.error(error);
  return json({ error: "Внутренняя ошибка сервера" }, 500);
}

export async function readJson(request: Request, maxBytes = 200_000): Promise<unknown> {
  const body = await request.text();
  if (Buffer.byteLength(body) > maxBytes) throw new HttpError(413, "Слишком большой запрос");
  try { return JSON.parse(body); } catch { throw new HttpError(400, "Некорректный JSON"); }
}

/** CSRF protection: state-changing admin requests must originate from this site. */
export function assertSameOrigin(request: Request) {
  if (["GET", "HEAD"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  const allowed = new Set([new URL(env.appUrl).origin]);
  const host = request.headers.get("host");
  if (host && !env.isProduction) allowed.add(`http://${host}`);
  if (!origin || !allowed.has(origin)) throw new HttpError(403, "Запрос с постороннего адреса отклонён. Проверьте APP_URL.");
}

type Ctx<P> = { params: Promise<P> };

export function adminRoute<P = Record<string, never>>(handler: (request: Request, admin: Admin, params: P) => Promise<Response>) {
  return async (request: Request, ctx: Ctx<P>) => {
    try {
      assertSameOrigin(request);
      const admin = await getAdmin();
      if (!admin) throw new HttpError(401, "Войдите в админ-панель");
      const limit = await rateLimit(`admin:${admin.id}`, 300, 60);
      if (!limit.ok) throw new HttpError(429, "Слишком много запросов", { "Retry-After": String(limit.retryAfter) });
      return await handler(request, admin, await ctx.params);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
