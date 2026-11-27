import { z } from "zod";
import { slugify } from "@/lib/slug";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { adminRoute, HttpError, json, readJson } from "@/server/http";

export const genreName = z.object({ name: z.string().trim().min(1, "Укажите название").max(60) });

export const POST = adminRoute(async (request, admin) => {
  const { name } = genreName.parse(await readJson(request));
  const slug = slugify(name);
  if (!slug) throw new HttpError(422, "Название должно содержать буквы или цифры");
  const genre = await db.genre.create({ data: { name, slug } });
  await audit(admin.email, "genre.created", "Genre", genre.id, { name });
  return json({ id: genre.id, name }, 201);
});
