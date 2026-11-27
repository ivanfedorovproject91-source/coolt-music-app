import { ArtistEditor } from "@/components/admin/ArtistEditor";
import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";

export default async function NewArtist() {
  await requireAdminPage();
  return <><PageTitle title="Новый артист" /><ArtistEditor initial={{ name: "", slug: "", photoKey: null, photoUrl: null, biography: "", style: "", socialLinks: [], featured: false }} /></>;
}
