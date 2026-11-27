"use client";

import { useEffect, useState } from "react";
import { Wordmark } from "@/components/Mark";
import { Label } from "@/components/admin/ui";
import { futureReleasedError, validateCatalog, type Catalog, type ContentArtist, type ContentRelease } from "@/static/lib/content";
import { readCatalog, repoName, writeCatalog } from "@/static/lib/github";
import { ArtistForm } from "./ArtistForm";
import { ReleaseForm } from "./ReleaseForm";
import { SiteForm } from "./SiteForm";

const KEY = "coolt-admin-key";
const store = {
  get: () => { try { return sessionStorage.getItem(KEY) ?? ""; } catch { return ""; } },
  set: (v: string) => { try { if (v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); } catch {} },
};
type Tab = "releases" | "artists" | "site";
export type Save = (next: Catalog) => Promise<boolean>;

export function AdminApp() {
  const [token, setToken] = useState("");
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [sha, setSha] = useState("");
  const [tab, setTab] = useState<Tab>("releases");
  const [editing, setEditing] = useState<{ index: number } | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (key: string) => {
    setBusy(true); setMessage(null);
    try {
      const file = await readCatalog<Catalog>(key);
      setCatalog(file.data); setSha(file.sha); setToken(key); setEditing(null); store.set(key);
    } catch (e) { setMessage({ text: (e as Error).message, ok: false }); }
    finally { setBusy(false); }
  };
  useEffect(() => { const saved = store.get(); if (saved) void load(saved); }, []);

  const save: Save = async (next) => {
    const errors = validateCatalog(next);
    if (errors.length) { setMessage({ text: errors.slice(0, 5).join("\n"), ok: false }); return false; }
    setBusy(true); setMessage(null);
    try {
      setSha(await writeCatalog(token, next, sha)); setCatalog(next);
      setMessage({ text: "Сохранено. Приложение обновится через 1–3 минуты.", ok: true });
      return true;
    } catch (e) { setMessage({ text: (e as Error).message, ok: false }); return false; }
    finally { setBusy(false); }
  };
  const status = message && <p role="status" className={`whitespace-pre-line text-sm ${message.ok ? "text-acid" : "text-danger"}`}>{message.text}</p>;

  if (!catalog) {
    return (
      <main lang="ru" className="mx-auto max-w-md px-4 py-12">
        <Wordmark className="w-56" />
        <h1 className="mt-6 text-2xl">Панель управления лейблом</h1>
        <form className="mt-6 space-y-3" onSubmit={(e) => { e.preventDefault(); void load(String(new FormData(e.currentTarget).get("key")).trim()); }}>
          <Label text="Ключ доступа GitHub"><input className="field" name="key" type="password" autoComplete="off" required /></Label>
          <button className="btn btn-acid cut w-full" disabled={busy}>{busy ? "Проверяем…" : "Войти"}</button>
          {status}
        </form>
        <div className="mt-8 space-y-2 text-sm text-mute">
          <p>Как получить ключ (один раз):</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Откройте <a className="text-acid underline" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">создание fine-grained token</a>.</li>
            <li>Repository access: <b>Only select repositories</b> → {repoName.split("/")[1]}.</li>
            <li>Permissions → Repository permissions → <b>Contents: Read and write</b>.</li>
            <li>Нажмите Generate token и вставьте ключ сюда.</li>
          </ol>
          <p>Ключ хранится только в этой вкладке браузера и отправляется только в GitHub. Никому его не передавайте. Входите со своего устройства, не из Telegram.</p>
        </div>
      </main>
    );
  }

  const close = () => { setEditing(null); setMessage(null); };
  return (
    <main lang="ru" className="mx-auto max-w-4xl px-4 py-5">
      <div className="flex items-center justify-between gap-3">
        <Wordmark className="w-28" />
        <div className="flex gap-4 text-sm text-mute">
          <button type="button" onClick={() => load(token)}>Загрузить заново</button>
          <button type="button" onClick={() => { store.set(""); window.location.reload(); }}>Выйти</button>
        </div>
      </div>
      <nav className="mt-4 flex gap-5 border-b border-line">
        {([["releases", "Релизы"], ["artists", "Артисты"], ["site", "О лейбле"]] as const).map(([id, name]) => (
          <button key={id} type="button" aria-current={tab === id} onClick={() => { setTab(id); close(); }} className={`min-h-11 border-b-2 ${tab === id ? "border-acid" : "border-transparent text-mute"}`}>{name}</button>
        ))}
      </nav>
      <p className="mt-3 border-l-2 border-acid pl-3 text-sm text-mute">Репозиторий открытый: всё сохранённое здесь, включая черновики и загруженные файлы, можно увидеть на GitHub. Не загружайте невышедшее аудио до даты релиза.</p>
      <div className="my-4">{status}</div>

      {tab === "site" && <SiteForm catalog={catalog} busy={busy} save={save} />}

      {tab === "releases" && (editing ? (
        <ReleaseForm key={editing.index} token={token} catalog={catalog} index={editing.index} busy={busy} onCancel={close} status={status}
          onSave={async (release: ContentRelease | null) => {
            const early = release && futureReleasedError(release, catalog.site.timezone);
            if (early) return setMessage({ text: early, ok: false });
            const releases = [...catalog.releases];
            if (!release) releases.splice(editing.index, 1);
            else {
              if (release.featured) releases.forEach((r, i) => (releases[i] = { ...r, featured: false }));
              if (editing.index < 0) releases.unshift(release); else releases[editing.index] = release;
            }
            if (await save({ ...catalog, releases })) setEditing(null);
          }} />
      ) : (
        <>
          {catalog.artists.length === 0 ? <p className="text-mute">Сначала добавьте артиста во вкладке «Артисты».</p>
            : <button type="button" className="btn btn-acid cut" onClick={() => setEditing({ index: -1 })}>Новый релиз</button>}
          <ul className="mt-4">{catalog.releases.map((r, i) => (
            <li key={r.slug} className="border-b border-line"><button type="button" className="flex w-full items-center justify-between gap-3 py-3 text-left" onClick={() => { setMessage(null); setEditing({ index: i }); }}>
              <span className="min-w-0"><span className="block truncate font-semibold">{r.title}</span><span className="block truncate text-sm text-mute">{r.releaseLocal.replace("T", " ")} {r.catalogNumber}</span></span>
              <span className="text-sm text-acid">{r.status[0] + r.status.slice(1).toLowerCase()}</span>
            </button></li>
          ))}</ul>
        </>
      ))}

      {tab === "artists" && (editing ? (
        <ArtistForm key={editing.index} token={token} catalog={catalog} index={editing.index} busy={busy} onCancel={close}
          onSave={async (artist: ContentArtist | null) => {
            const artists = [...catalog.artists];
            if (!artist) artists.splice(editing.index, 1);
            else if (editing.index < 0) artists.push(artist); else artists[editing.index] = artist;
            if (await save({ ...catalog, artists })) setEditing(null);
          }} />
      ) : (
        <>
          <button type="button" className="btn btn-acid cut" onClick={() => setEditing({ index: -1 })}>Новый артист</button>
          <ul className="mt-4">{catalog.artists.map((a, i) => <li key={a.slug} className="border-b border-line"><button type="button" className="w-full py-3 text-left" onClick={() => { setMessage(null); setEditing({ index: i }); }}>{a.name} <span className="text-sm text-mute">{a.style}</span></button></li>)}</ul>
        </>
      ))}
    </main>
  );
}
