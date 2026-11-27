import { notFound } from "next/navigation";
import { ArtistEditor } from "@/components/admin/ArtistEditor";
import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db";
import { publicUrl } from "@/server/storage";

export default async function EditArtist({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const a = await db.artist.findUnique({ where: { id } });
  if (!a) notFound();
  return <><PageTitle title={a.name} /><ArtistEditor id={id} initial={{ name: a.name, slug: a.slug, photoKey: a.photoKey, photoUrl: publicUrl(a.photoKey), biography: a.biography, style: a.style, socialLinks: a.socialLinks as { label: string; url: string }[], featured: a.featured }} /></>;
}
