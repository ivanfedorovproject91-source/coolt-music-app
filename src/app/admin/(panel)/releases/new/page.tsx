import { ReleaseEditor } from "@/components/admin/ReleaseEditor";
import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";
import { getSite } from "@/server/settings";
import { editorOptions } from "../form-data";

export default async function NewRelease() {
  await requireAdminPage();
  const [options, site] = await Promise.all([editorOptions(), getSite()]);
  return (
    <>
      <PageTitle title="Новый релиз" />
      <ReleaseEditor {...options} initial={{ title: "", slug: "", artistId: "", artistCredit: "", genreId: "", coverKey: null, coverUrl: null, releaseLocal: "", timezone: site.timezone, catalogNumber: "", description: "", status: "DRAFT", announce: true, notify: true, featured: false, tracks: [{ uid: "first", title: "", mixName: "", artistCredit: "", previewKey: null, previewUrl: null, duration: null }], links: [{ platform: "BEATPORT", url: "", label: "" }] }} />
    </>
  );
}
