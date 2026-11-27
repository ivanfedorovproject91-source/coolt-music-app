"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError, type Issue } from "./api";
import { Label } from "./ui";
import { UploadComponent } from "./UploadComponent";

export type ArtistForm = { name: string; slug: string; photoKey: string | null; photoUrl: string | null; biography: string; style: string; socialLinks: { label: string; url: string }[]; featured: boolean };

export function ArtistEditor({ id, initial }: { id?: string; initial: ArtistForm }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ArtistForm>(k: K, v: ArtistForm[K]) => { setMessage(""); setForm((f) => ({ ...f, [k]: v })); };
  const err = (p: string) => issues.find((i) => i.path === p)?.message;
  const setLink = (i: number, patch: object) => set("socialLinks", form.socialLinks.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setIssues([]);
    try {
      await api(id ? `/api/admin/artists/${id}` : "/api/admin/artists", id ? "PUT" : "POST", { ...form, socialLinks: form.socialLinks.filter((l) => l.url.trim()) });
      if (!id) router.push("/admin/artists"); else setMessage("Сохранено");
      router.refresh();
    } catch (e) { setIssues(e instanceof ApiError ? e.issues : []); setMessage((e as Error).message); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Удалить артиста «${form.name}»?`)) return;
    try { await api(`/api/admin/artists/${id}`, "DELETE"); router.push("/admin/artists"); router.refresh(); }
    catch (e) { setMessage((e as Error).message); }
  };

  return (
    <form onSubmit={save} className="max-w-2xl space-y-5" noValidate>
      <Label text="Имя" error={err("name")}><input className="field" name="name" value={form.name} onChange={(e) => set("name", e.target.value)} /></Label>
      <Label text="Стиль музыки"><input className="field" name="style" value={form.style} onChange={(e) => set("style", e.target.value)} /></Label>
      <Label text="Биография"><textarea className="field" rows={6} value={form.biography} onChange={(e) => set("biography", e.target.value)} /></Label>
      <Label text="Slug" error={err("slug")} hint="Пусто — создастся из имени."><input className="field" value={form.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} /></Label>
      <UploadComponent kind="photo" value={form.photoKey} url={form.photoUrl} onChange={(f) => { set("photoKey", f?.key ?? null); set("photoUrl", f?.url ?? null); }} />
      <div>
        <h2 className="mb-2 text-xl">Социальные сети</h2>
        {form.socialLinks.map((l, i) => (
          <div key={i} className="mb-2 flex flex-wrap gap-2">
            <input className="field !w-40" placeholder="Instagram" aria-label="Название ссылки" value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} />
            <input className="field min-w-0 flex-1" placeholder="https://" aria-label="Адрес ссылки" aria-invalid={!!err(`socialLinks.${i}.url`)} value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} />
            <button type="button" className="px-2 text-sm text-mute" onClick={() => set("socialLinks", form.socialLinks.filter((_, j) => j !== i))}>Убрать</button>
          </div>
        ))}
        <button type="button" className="btn btn-line !min-h-10 !text-xs" onClick={() => set("socialLinks", [...form.socialLinks, { label: "", url: "" }])}>Добавить ссылку</button>
      </div>
      <label className="flex items-center gap-3"><input type="checkbox" className="size-5 accent-[#d9f34a]" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} />Показывать в Selected Artists</label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-acid cut" disabled={busy}>{busy ? "Сохраняем…" : "Сохранить"}</button>
        {id && <button type="button" className="ml-auto text-sm text-mute hover:text-danger" onClick={remove}>Удалить артиста</button>}
        {message && <p role="status" className={`w-full text-sm ${message === "Сохранено" ? "text-acid" : "text-danger"}`}>{message}</p>}
      </div>
    </form>
  );
}
