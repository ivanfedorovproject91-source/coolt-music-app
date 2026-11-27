import { z } from "zod";
import { audit } from "@/server/audit";
import { adminRoute, json, readJson } from "@/server/http";
import { runImport } from "@/server/integrations/import";

const schema = z.object({ format: z.enum(["csv", "json"]), content: z.string().min(1).max(1_000_000), fileName: z.string().max(200).optional(), commit: z.boolean() });

export const POST = adminRoute(async (request, admin) => {
  const body = schema.parse(await readJson(request, 1_500_000));
  const result = await runImport({ ...body, actor: admin.email });
  if (body.commit) await audit(admin.email, "import.completed", "ImportJob", undefined, result.summary);
  return json(result);
});
