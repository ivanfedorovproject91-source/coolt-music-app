import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import { PlayerProvider } from "@/components/player/PlayerProvider";
import { ReleaseCard } from "@/components/ReleaseCard";
import { ReleaseView } from "@/components/ReleaseView";
import { requireAdminPage } from "@/server/admin-auth";
import { releaseInclude, toDetail } from "@/server/catalog";
import { db } from "@/server/db";

export default async function PreviewRelease({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const release = await db.release.findUnique({ where: { id }, include: releaseInclude });
  if (!release) notFound();
  // Preview shows the page as it will look once released, including audio and links.
  const view = toDetail({ ...release, status: "RELEASED" });
  return (
    <>
      <PageTitle title="Предпросмотр"><StatusBadge status={release.status} /><Link href={`/admin/releases/${id}`} className="btn btn-line !min-h-10 !text-xs">К редактированию</Link></PageTitle>
      <p className="mb-5 text-sm text-mute">Так релиз будет выглядеть после выхода. Сама по себе эта страница ничего не публикует.</p>
      <div className="mb-8 w-44" inert><ReleaseCard release={view} href="#" /></div>
      <div lang="en" className="max-w-4xl border border-line p-4"><PlayerProvider><ReleaseView release={view} preview /></PlayerProvider></div>
    </>
  );
}
