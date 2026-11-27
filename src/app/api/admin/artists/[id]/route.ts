import { artistSchema } from "@/lib/validation";
import { deleteArtist, saveArtist } from "@/server/admin-service";
import { adminRoute, json, readJson } from "@/server/http";

type P = { id: string };
export const PUT = adminRoute<P>(async (request, admin, { id }) => {
  await saveArtist(artistSchema.parse(await readJson(request)), admin.email, id);
  return json({ id });
});
export const DELETE = adminRoute<P>(async (_request, admin, { id }) => {
  await deleteArtist(id, admin.email);
  return json({ ok: true });
});
