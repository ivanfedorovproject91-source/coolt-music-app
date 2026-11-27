import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { requireAdminPage } from "@/server/admin-auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Админка" };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  return (
    <div lang="ru" className="min-h-dvh md:grid md:grid-cols-[220px_minmax(0,1fr)]">
      <AdminSidebar email={admin.email} />
      <main className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
