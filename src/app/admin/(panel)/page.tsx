import Link from "next/link";
import { PageTitle, STATUS_NAMES, StatusBadge } from "@/components/admin/ui";
import { Artwork } from "@/components/Artwork";
import type { ReleaseStatus } from "@/generated/prisma/client";
import { formatReleaseDate } from "@/lib/time";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db";
import { publicUrl } from "@/server/storage";

export default async function AdminReleases({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await requireAdminPage();
  const { q = "", status = "" } = await searchParams;
  const valid = status in STATUS_NAMES ? (status as ReleaseStatus) : undefined;
  const match = { contains: q.slice(0, 100), mode: "insensitive" as const };
  const [releases, lastTick, overdue] = await Promise.all([
    db.release.findMany({ where: { status: valid, ...(q ? { OR: [{ title: match }, { catalogNumber: match }, { artist: { name: match } }] } : {}) }, include: { artist: true }, orderBy: [{ releaseDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 300 }),
    db.setting.findUnique({ where: { key: "lastTick" } }),
    db.release.count({ where: { status: "SCHEDULED", releaseDate: { lte: new Date(Date.now() - 5 * 60_000) } } }),
  ]);
  const stale = !lastTick || Date.now() - new Date(lastTick.value as string).getTime() > 15 * 60_000;
  return (
    <>
      <PageTitle title="Релизы"><Link href="/admin/releases/new" className="btn btn-acid cut">Новый релиз</Link></PageTitle>
      {(stale || overdue > 0) && <p role="alert" className="mb-4 border-l-2 border-danger pl-3 text-sm">Планировщик не запускался больше 15 минут. Каталог показывает релизы вовремя, но уведомления не отправляются. Проверьте cron или worker (см. docs/DEPLOYMENT.md).</p>}
      <form className="mb-4 flex flex-wrap gap-2">
        <input className="field !w-64" name="q" defaultValue={q} placeholder="Название, артист, номер" aria-label="Поиск" />
        <select className="field !w-auto" name="status" defaultValue={status} aria-label="Статус"><option value="">Все статусы</option>{Object.entries(STATUS_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn btn-line">Найти</button>
      </form>
      <ul>
        {releases.map((r) => (
          <li key={r.id} className="border-b border-line">
            <Link href={`/admin/releases/${r.id}`} className="flex items-center gap-3 py-3 hover:bg-panel">
              <Artwork src={publicUrl(r.coverKey)} alt="" className="size-14 shrink-0" />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.title}{r.featured && <span className="ml-2 text-xs text-acid">Featured</span>}{r.isDemo && <span className="ml-2 text-xs text-mute">DEMO</span>}</span><span className="block truncate text-sm text-mute">{r.artistCredit || r.artist.name} {r.catalogNumber}</span></span>
              <span className="hidden text-sm text-mute sm:block">{formatReleaseDate(r.releaseLocal)}{r.releaseLocal && `, ${r.releaseLocal.slice(11)}`}</span>
              <StatusBadge status={r.status} />
            </Link>
          </li>
        ))}
      </ul>
      {!releases.length && <p className="py-8 text-mute">{q || valid ? "Ничего не найдено." : "Каталог пуст. Сначала добавьте артиста, затем первый релиз."}</p>}
    </>
  );
}
