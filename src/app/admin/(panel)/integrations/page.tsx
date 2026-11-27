import { IntegrationPanel } from "@/components/admin/IntegrationPanel";
import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db";
import { PROVIDERS } from "@/server/integrations/proton";

export default async function Integrations() {
  await requireAdminPage();
  const [settings, jobs] = await Promise.all([db.integrationSettings.findUnique({ where: { provider: "proton" } }), db.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 10 })]);
  return (
    <>
      <PageTitle title="Proton и импорт" />
      <ul className="mb-10 max-w-3xl">
        {PROVIDERS.map((p) => <li key={p.id} className="border-b border-line py-3"><p className="font-semibold">{p.name} <span className={`ml-2 text-sm ${p.available ? "text-acid" : "text-mute"}`}>{p.available ? "работает" : "не подключено"}</span></p><p className="text-sm text-mute">{p.note}</p></li>)}
      </ul>
      <IntegrationPanel initial={{ labelName: "", contact: "", notes: "", ...(settings?.config as object) }} />
      {jobs.length > 0 && <section className="mt-10 max-w-3xl"><h2 className="mb-2 text-xl">Последние импорты</h2><ul className="text-sm">{jobs.map((j) => <li key={j.id} className="border-b border-line py-2">{j.createdAt.toLocaleString("ru-RU")} {j.fileName}: создано {j.created} из {j.total}, пропущено {j.skipped}</li>)}</ul></section>}
    </>
  );
}
