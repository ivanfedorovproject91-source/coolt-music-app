import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { Wordmark } from "@/components/Mark";
import { getAdmin } from "@/server/admin-auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Вход" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return <main lang="ru" className="mx-auto max-w-sm px-4 pt-[18vh]"><Wordmark className="w-56" /><p className="mt-3 text-mute">Панель управления лейблом</p><LoginForm /></main>;
}
