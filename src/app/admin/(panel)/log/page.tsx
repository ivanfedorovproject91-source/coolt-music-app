import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db";

export default async function Log() {
  await requireAdminPage();
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <>
      <PageTitle title="Журнал действий" />
      <ul className="text-sm">{logs.map((l) => <li key={l.id} className="grid gap-x-3 border-b border-line py-2 sm:grid-cols-[170px_1fr_1fr]"><span className="text-mute">{l.createdAt.toLocaleString("ru-RU", { timeZone: "Europe/Warsaw" })}</span><span>{l.action} <span className="text-mute">{(l.meta as { title?: string; name?: string }).title ?? (l.meta as { name?: string }).name}</span></span><span className="truncate text-mute">{l.actor}</span></li>)}</ul>
    </>
  );
}
