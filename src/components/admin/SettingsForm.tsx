"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SiteSettings } from "@/lib/validation";
import { api, ApiError, type Issue } from "./api";
import { Label } from "./ui";

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const router = useRouter();
  const [site, setSite] = useState(initial);
  const [rezone, setRezone] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => { setMessage(""); setSite((s) => ({ ...s, [k]: v })); };
  const err = (p: string) => issues.find((i) => i.path === `site.${p}`)?.message;
  const setLink = (i: number, patch: object) => set("links", site.links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <form className="max-w-2xl space-y-5" noValidate onSubmit={async (e) => {
      e.preventDefault(); setIssues([]);
      try { await api("/api/admin/settings", "PUT", { site: { ...site, links: site.links.filter((l) => l.url.trim()) }, rezoneScheduled: rezone }); setMessage("Сохранено"); router.refresh(); }
      catch (x) { setIssues(x instanceof ApiError ? x.issues : []); setMessage((x as Error).message); }
    }}>
      <Label text="Слоган на главной" error={err("slogan")}><input className="field" value={site.slogan} onChange={(e) => set("slogan", e.target.value)} /></Label>
      <Label text="Текст раздела About" error={err("about")}><textarea className="field" rows={9} value={site.about} onChange={(e) => set("about", e.target.value)} /></Label>
      <Label text="Контактный email" error={err("contactEmail")}><input className="field" type="email" value={site.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} /></Label>
      <div>
        <h2 className="mb-2 text-xl">Ссылки лейбла</h2>
        {site.links.map((l, i) => (
          <div key={i} className="mb-2 flex flex-wrap gap-2">
            <input className="field !w-40" aria-label="Название ссылки" placeholder="Название" value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} />
            <input className="field min-w-0 flex-1" aria-label="Адрес ссылки" placeholder="https://" value={l.url} aria-invalid={!!err(`links.${i}.url`)} onChange={(e) => setLink(i, { url: e.target.value })} />
            <button type="button" className="px-2 text-sm text-mute" onClick={() => set("links", site.links.filter((_, j) => j !== i))}>Убрать</button>
          </div>
        ))}
        <button type="button" className="btn btn-line !min-h-10 !text-xs" onClick={() => set("links", [...site.links, { label: "", url: "" }])}>Добавить ссылку</button>
      </div>
      <Label text="Часовой пояс лейбла" error={err("timezone")} hint="Используется по умолчанию для новых релизов и импорта."><input className="field" value={site.timezone} onChange={(e) => set("timezone", e.target.value)} /></Label>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-5 accent-[#d9f34a]" checked={rezone} onChange={(e) => setRezone(e.target.checked)} />Перенести ещё не вышедшие релизы в этот пояс (то же время на часах в новом поясе)</label>
      <button className="btn btn-acid cut">Сохранить</button>
      {message && <p role="status" className={`text-sm ${message === "Сохранено" ? "text-acid" : "text-danger"}`}>{message}</p>}
    </form>
  );
}
