import { z } from "zod";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { adminRoute, json, readJson } from "@/server/http";

type P = { id: string };
const schema = z.object({ name: z.string().trim().min(1).max(60) });

export const PUT = adminRoute<P>(async (request, admin, { id }) => {
  const { name } = schema.parse(await readJson(request));
  await db.genre.update({ where: { id }, data: { name } });
  await audit(admin.email, "genre.updated", "Genre", id, { name });
  return json({ ok: true });
});
export const DELETE = adminRoute<P>(async (_request, admin, { id }) => {
  const genre = await db.genre.delete({ where: { id } });
  await audit(admin.email, "genre.deleted", "Genre", id, { name: genre.name });
  return json({ ok: true });
});
