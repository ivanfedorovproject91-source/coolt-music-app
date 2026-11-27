"use client";

import { useState } from "react";
import { Label } from "@/components/admin/ui";
import { slugify } from "@/lib/slug";
import type { Catalog, ContentArtist } from "@/static/lib/content";
import { Check, LinksField } from "./fields";
import { Upload } from "./Upload";

type Props = { token: string; catalog: Catalog; index: number; busy: boolean; onCancel: () => void; onSave: (a: ContentArtist | null) => void };

export function ArtistForm({ token, catalog, index, busy, onCancel, onSave }: Props) {
  const [a, setA] = useState<ContentArtist>(catalog.artists[index] ?? { slug: "", name: "", style: "", biography: "", photo: "", featured: true, socialLinks: [] });
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof ContentArtist>(k: K, v: ContentArtist[K]) => setA((x) => ({ ...x, [k]: v }));
  const used = index >= 0 && catalog.releases.some((r) => r.artist === a.slug);

  const finished = () => {
    let slug = a.slug || slugify(a.name) || "artist";
    const taken = catalog.artists.filter((_, i) => i !== index).map((x) => x.slug);
    if (!a.slug) for (let n = 2, root = slug; taken.includes(slug); n++) slug = `${root}-${n}`;
    return { ...a, slug, socialLinks: a.socialLinks.filter((l) => l.url) };
  };
  return (
    <div className="max-w-2xl space-y-4">
      <Label text="Имя"><input className="field" name="name" value={a.name} onChange={(e) => set("name", e.target.value)} /></Label>
      <Label text="Стиль музыки"><input className="field" value={a.style} onChange={(e) => set("style", e.target.value)} /></Label>
      <Label text="Биография"><textarea className="field" rows={5} value={a.biography} onChange={(e) => set("biography", e.target.value)} /></Label>
      <Upload token={token} kind="photos" value={a.photo} onBusy={setUploading} onChange={(f) => set("photo", f)} />
      <div><h2 className="mb-2 text-xl">Социальные сети</h2><LinksField links={a.socialLinks} onChange={(v) => set("socialLinks", v)} /></div>
      <Check checked={a.featured} onChange={(v) => set("featured", v)} text="Показывать в Selected Artists" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-acid cut" disabled={busy || uploading} onClick={() => onSave(finished())}>{busy ? "Сохраняем…" : "Сохранить"}</button>
        <button type="button" className="btn btn-line" onClick={onCancel}>Отмена</button>
        {index >= 0 && <button type="button" className="ml-auto text-sm text-mute disabled:opacity-40" disabled={busy || used} title={used ? "У артиста есть релизы" : undefined} onClick={() => window.confirm(`Удалить артиста «${a.name}»?`) && onSave(null)}>Удалить</button>}
      </div>
    </div>
  );
}
