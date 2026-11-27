import { releaseSchema } from "@/lib/validation";
import { saveRelease } from "@/server/admin-service";
import { adminRoute, json, readJson } from "@/server/http";

export const POST = adminRoute(async (request, admin) => {
  const release = await saveRelease(releaseSchema.parse(await readJson(request)), admin.email);
  return json({ id: release.id }, 201);
});
