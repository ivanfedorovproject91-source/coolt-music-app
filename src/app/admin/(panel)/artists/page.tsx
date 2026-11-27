import Link from "next/link";
import { PageTitle } from "@/components/admin/ui";
import { Artwork } from "@/components/Artwork";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db";
import { publicUrl } from "@/server/storage";

export default async function AdminArtists() {
  await requireAdminPage();
  const artists = await db.artist.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { releases: true } } } });
  return (
    <>
      <PageTitle title="Артисты"><Link href="/admin/artists/new" className="btn btn-acid cut">Новый артист</Link></PageTitle>
      <ul>{artists.map((a) => (
        <li key={a.id} className="border-b border-line"><Link href={`/admin/artists/${a.id}`} className="flex items-center gap-3 py-3 hover:bg-panel">
          <Artwork src={publicUrl(a.photoKey)} alt="" className="size-12 shrink-0" />
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.name}</span><span className="block truncate text-sm text-mute">{a.style}</span></span>
          <span className="text-sm text-mute">релизов: {a._count.releases}</span>
        </Link></li>
      ))}</ul>
      {!artists.length && <p className="text-mute">Артистов пока нет.</p>}
    </>
  );
}
