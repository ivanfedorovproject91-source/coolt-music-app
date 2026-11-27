import { releaseSchema } from "@/lib/validation";
import { deleteRelease, saveRelease } from "@/server/admin-service";
import { adminRoute, json, readJson } from "@/server/http";

type P = { id: string };
export const PUT = adminRoute<P>(async (request, admin, { id }) => {
  await saveRelease(releaseSchema.parse(await readJson(request)), admin.email, id);
  return json({ id });
});
export const DELETE = adminRoute<P>(async (_request, admin, { id }) => {
  await deleteRelease(id, admin.email);
  return json({ ok: true });
});
