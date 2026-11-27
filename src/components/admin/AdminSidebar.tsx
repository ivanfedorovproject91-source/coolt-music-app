"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "../Mark";
import { api } from "./api";

const ITEMS = [["/admin", "Релизы"], ["/admin/artists", "Артисты"], ["/admin/genres", "Жанры"], ["/admin/notifications", "Уведомления"], ["/admin/integrations", "Proton и импорт"], ["/admin/settings", "О лейбле"], ["/admin/log", "Журнал"]] as const;

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const logout = async () => { await api("/api/admin/logout", "POST", {}).catch(() => {}); window.location.href = "/admin/login"; };
  return (
    <aside className="flex min-w-0 flex-col border-b border-line bg-panel md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
      <div className="flex items-center justify-between p-4"><Link href="/admin"><Wordmark className="w-28" /></Link><button type="button" onClick={logout} className="text-sm text-mute md:hidden">Выйти</button></div>
      <nav aria-label="Разделы админки" className="flex overflow-x-auto md:flex-col">
        {ITEMS.map(([href, label]) => {
          const active = href === "/admin" ? pathname === href || pathname.startsWith("/admin/releases") : pathname.startsWith(href);
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`shrink-0 border-b-2 px-4 py-3 text-sm md:border-b-0 md:border-l-2 ${active ? "border-acid text-white" : "border-transparent text-mute hover:text-white"}`}>{label}</Link>;
        })}
      </nav>
      <div className="mt-auto hidden p-4 text-xs text-mute md:block">
        <p className="truncate">{email}</p>
        <a href="/" target="_blank" className="mt-3 block hover:text-white">Открыть приложение</a>
        <button type="button" onClick={logout} className="mt-3 hover:text-white">Выйти</button>
      </div>
    </aside>
  );
}
