import { z } from "zod";
import { siteSchema } from "@/lib/validation";
import { saveSite } from "@/server/admin-service";
import { adminRoute, json, readJson } from "@/server/http";

const schema = z.object({ site: siteSchema, rezoneScheduled: z.boolean().default(false) });

export const PUT = adminRoute(async (request, admin) => {
  const { site, rezoneScheduled } = schema.parse(await readJson(request));
  await saveSite(site, admin.email, rezoneScheduled);
  return json({ ok: true });
});
