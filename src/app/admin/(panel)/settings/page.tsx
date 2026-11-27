import { SettingsForm } from "@/components/admin/SettingsForm";
import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";
import { getSite } from "@/server/settings";

export default async function SettingsPage() {
  await requireAdminPage();
  return <><PageTitle title="О лейбле" /><SettingsForm initial={await getSite()} /></>;
}
