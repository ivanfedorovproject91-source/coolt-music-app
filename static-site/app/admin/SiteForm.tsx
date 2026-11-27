"use client";

import { useState } from "react";
import { Label } from "@/components/admin/ui";
import type { Catalog } from "@/static/lib/content";
import type { Save } from "./AdminApp";
import { LinksField } from "./fields";

export function SiteForm({ catalog, busy, save }: { catalog: Catalog; busy: boolean; save: Save }) {
  const [site, setSite] = useState(catalog.site);
  const set = <K extends keyof Catalog["site"]>(k: K, v: Catalog["site"][K]) => setSite((s) => ({ ...s, [k]: v }));
  return (
    <div className="max-w-2xl space-y-4">
      <Label text="Слоган на главной"><input className="field" value={site.slogan} onChange={(e) => set("slogan", e.target.value)} /></Label>
      <Label text="Текст раздела About"><textarea className="field" rows={8} value={site.about} onChange={(e) => set("about", e.target.value)} /></Label>
      <Label text="Контактный email"><input className="field" type="email" value={site.contactEmail} onChange={(e) => set("contactEmail", e.target.value.trim())} /></Label>
      <Label text="Telegram-канал лейбла (имя без @)" hint="Появится кнопка Join the channel."><input className="field" value={site.telegramChannel} onChange={(e) => set("telegramChannel", e.target.value.trim().replace(/^@/, ""))} /></Label>
      <Label text="Часовой пояс" hint="Время всех релизов считается в этом поясе."><input className="field" value={site.timezone} onChange={(e) => set("timezone", e.target.value.trim())} /></Label>
      <div><h2 className="mb-2 text-xl">Ссылки лейбла</h2><LinksField links={site.links} onChange={(v) => set("links", v)} /></div>
      <button type="button" className="btn btn-acid cut" disabled={busy} onClick={() => save({ ...catalog, site: { ...site, links: site.links.filter((l) => l.url) } })}>Сохранить</button>
    </div>
  );
}
