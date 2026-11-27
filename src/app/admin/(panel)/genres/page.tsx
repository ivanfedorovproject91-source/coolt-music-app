import { GenreManager } from "@/components/admin/GenreManager";
import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db";

export default async function Genres() {
  await requireAdminPage();
  const genres = await db.genre.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { releases: true } } } });
  return <><PageTitle title="Жанры" /><GenreManager genres={genres.map((g) => ({ id: g.id, name: g.name, count: g._count.releases }))} /></>;
}
