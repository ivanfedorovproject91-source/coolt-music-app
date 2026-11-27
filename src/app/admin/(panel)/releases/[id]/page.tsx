import Link from "next/link";
import { notFound } from "next/navigation";
import { ReleaseEditor } from "@/components/admin/ReleaseEditor";
import { PageTitle, StatusBadge } from "@/components/admin/ui";
import type { PlatformKey } from "@/lib/platforms";
import { requireAdminPage } from "@/server/admin-auth";
import { releaseInclude } from "@/server/catalog";
import { db } from "@/server/db";
import { publicUrl } from "@/server/storage";
import { editorOptions } from "../form-data";

export default async function EditRelease({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const [r, options] = await Promise.all([db.release.findUnique({ where: { id }, include: releaseInclude }), editorOptions()]);
  if (!r) notFound();
  return (
    <>
      <PageTitle title={r.title}><StatusBadge status={r.status} /><Link href={`/admin/releases/${id}/preview`} className="btn btn-line !min-h-10 !text-xs">Предпросмотр</Link></PageTitle>
      {/* A stale "Scheduled" form cannot undo a publication: the server rejects a past date for it. */}
      <ReleaseEditor id={id} {...options} initial={{
        title: r.title, slug: r.slug, artistId: r.artistId, artistCredit: r.artistCredit ?? "", genreId: r.genreId ?? "", coverKey: r.coverKey, coverUrl: publicUrl(r.coverKey),
        releaseLocal: r.releaseLocal ?? "", timezone: r.timezone, catalogNumber: r.catalogNumber ?? "", description: r.description, status: r.status, announce: r.announce, notify: r.notify, featured: r.featured,
        tracks: r.tracks.map((t) => ({ uid: t.id, title: t.title, mixName: t.mixName ?? "", artistCredit: t.artistCredit ?? "", previewKey: t.previewKey, previewUrl: publicUrl(t.previewKey), duration: t.duration })),
        links: r.platformLinks.map((l) => ({ platform: l.platform as PlatformKey, url: l.url, label: l.label ?? "" })),
      }} />
    </>
  );
}
