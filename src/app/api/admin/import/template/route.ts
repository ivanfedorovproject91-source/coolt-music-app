import { adminRoute } from "@/server/http";
import { CSV_COLUMNS } from "@/server/integrations/import";

export const GET = adminRoute(async () => new Response(`${CSV_COLUMNS.join(",")}\n`, {
  headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="coolt-import-template.csv"' },
}));
