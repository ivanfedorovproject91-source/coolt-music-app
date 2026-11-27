import { artistSchema } from "@/lib/validation";
import { saveArtist } from "@/server/admin-service";
import { adminRoute, json, readJson } from "@/server/http";

export const POST = adminRoute(async (request, admin) => json({ id: (await saveArtist(artistSchema.parse(await readJson(request)), admin.email)).id }, 201));
