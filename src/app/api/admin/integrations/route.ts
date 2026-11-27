import { z } from "zod";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { adminRoute, json, readJson } from "@/server/http";

const schema = z.object({ labelName: z.string().trim().max(120), contact: z.string().trim().max(200), notes: z.string().trim().max(4000) });

export const PUT = adminRoute(async (request, admin) => {
  const config = schema.parse(await readJson(request));
  await db.integrationSettings.upsert({ where: { provider: "proton" }, create: { provider: "proton", config }, update: { config } });
  await audit(admin.email, "integration.updated", "IntegrationSettings", "proton");
  return json({ ok: true });
});
