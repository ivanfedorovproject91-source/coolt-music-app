"use client";

import { useState } from "react";
import { Label, STATUS_NAMES } from "@/components/admin/ui";
import { PlayerProvider } from "@/components/player/PlayerProvider";
import { ReleaseView } from "@/components/ReleaseView";
import { PLATFORMS, PLATFORM_KEYS, platformUrlError, type PlatformKey } from "@/lib/platforms";
import { slugify } from "@/lib/slug";
import { nowIn, type Catalog, type ContentRelease, ContentTrack, Status } from "@/static/lib/content";
import { rawMediaUrl } from "@/static/lib/github";
import { toPublic } from "@/static/lib/public";
import { Check } from "./fields";
import { Upload } from "./Upload";

const emptyTrack: ContentTrack = { title: "", mixName: "", credit: "", preview: "", duration: null };
type Props = { token: string; catalog: Catalog; index: number; busy: boolean; onCancel: () => void; onSave: (r: ContentRelease | null) => void; status: React.ReactNode };

export function ReleaseForm({ token, catalog, index, busy, onCancel, onSave, status }: Props) {
  const [r, setR] = useState<ContentRelease>(catalog.releases[index] ?? {
    slug: "", title: "", artist: catalog.artists[0]?.slug ?? "", artistCredit: "", genre: "", catalogNumber: "", description: "", cover: "",
    releaseLocal: "", status: "DRAFT", announce: true, notify: true, featured: false, tracks: [{ ...emptyTrack }], links: [{ platform: "BEATPORT", url: "", label: "" }],
  });
  const [uploads, setUploads] = useState(0);
  const [preview, setPreview] = useState(false);
  const set = <K extends keyof ContentRelease>(k: K, v: ContentRelease[K]) => setR((x) => ({ ...x, [k]: v }));
  const track = (i: number, p: Partial<ContentTrack>) => setR((x) => ({ ...x, tracks: x.tracks.map((t, j) => (j === i ? { ...t, ...p } : t)) }));
  const onBusy = (b: boolean) => setUploads((n) => n + (b ? 1 : -1));

  const finished = (): ContentRelease => {
    let slug = r.slug || slugify(r.title) || "release";
    const taken = catalog.releases.filter((_, i) => i !== index).map((x) => x.slug);
    if (!r.slug) for (let n = 2, root = slug; taken.includes(slug); n++) slug = `${root}-${n}`;
    return { ...r, slug, links: r.links.filter((l) => l.url) };
  };

  if (preview) {
    // Shown as it will look once released.
    const draft = { ...finished(), slug: "preview", status: "RELEASED" as const, releaseLocal: "" };
    const shown = toPublic({ ...catalog, releases: [draft] }, "").releases[0];
    return (
      <div>
        <button type="button" className="btn btn-line" onClick={() => setPreview(false)}>Вернуться к редактированию</button>
        {shown ? (
          <div lang="en" className="mt-4 border border-line p-4" onClickCapture={(e) => { if ((e.target as HTMLElement).closest("a")) e.preventDefault(); }}>
            <PlayerProvider><ReleaseView preview release={{ ...shown, releaseLocal: r.releaseLocal || null, coverUrl: r.cover ? rawMediaUrl(r.cover) : null, tracks: shown.tracks.map((t, i) => ({ ...t, previewUrl: r.tracks[i]?.preview ? rawMediaUrl(r.tracks[i]!.preview) : null })) }} /></PlayerProvider>
          </div>
        ) : <p className="mt-4 text-mute">Выберите артиста, чтобы увидеть предпросмотр.</p>}
      </div>
    );
  }

  const unused = PLATFORM_KEYS.filter((p) => !r.links.some((l) => l.platform === p));
  return (
    <div className="space-y-7">
      <div className="grid gap-3 sm:grid-cols-2">
        <Label text="Название релиза"><input className="field" name="title" value={r.title} onChange={(e) => set("title", e.target.value)} /></Label>
        <Label text="Артист"><select className="field" value={r.artist} onChange={(e) => set("artist", e.target.value)}>{catalog.artists.map((a) => <option key={a.slug} value={a.slug}>{a.name}</option>)}</select></Label>
        <Label text="Подпись артистов (для коллабораций)"><input className="field" value={r.artistCredit} onChange={(e) => set("artistCredit", e.target.value)} /></Label>
        <Label text="Жанр"><input className="field" name="genre" value={r.genre} list="genres" onChange={(e) => set("genre", e.target.value)} /></Label>
        <datalist id="genres">{[...new Set(catalog.releases.map((x) => x.genre).filter(Boolean))].map((g) => <option key={g} value={g} />)}</datalist>
        <Label text="Каталожный номер"><input className="field" name="catalogNumber" value={r.catalogNumber} onChange={(e) => set("catalogNumber", e.target.value.trim())} /></Label>
        <Label text={`Дата и время выхода (${catalog.site.timezone})`} hint={`Сейчас в этом поясе: ${nowIn(catalog.site.timezone)}. Часовой пояс меняется во вкладке «О лейбле».`}><input className="field" name="releaseLocal" type="datetime-local" value={r.releaseLocal} onChange={(e) => set("releaseLocal", e.target.value)} /></Label>
      </div>
      <Label text="Описание"><textarea className="field" rows={4} value={r.description} onChange={(e) => set("description", e.target.value)} /></Label>
      <section><h2 className="mb-2 text-xl">Обложка</h2><Upload token={token} kind="covers" value={r.cover} onBusy={onBusy} onChange={(f) => set("cover", f)} /></section>
      <section>
        <h2 className="mb-2 text-xl">Треки</h2>
        {r.tracks.map((t, i) => (
          <div key={i} className="mb-3 space-y-2 bg-panel p-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <input className="field" placeholder="Название трека" aria-label={`Название трека ${i + 1}`} value={t.title} onChange={(e) => track(i, { title: e.target.value })} />
              <input className="field" placeholder="Версия (Original Mix)" aria-label={`Версия трека ${i + 1}`} value={t.mixName} onChange={(e) => track(i, { mixName: e.target.value })} />
              <input className="field" placeholder="Артисты, если отличаются" aria-label={`Артисты трека ${i + 1}`} value={t.credit} onChange={(e) => track(i, { credit: e.target.value })} />
            </div>
            {/* Keyed by file so a local preview never follows the wrong track after removal. */}
            <Upload key={t.preview || `empty-${i}`} token={token} kind="previews" value={t.preview} onBusy={onBusy} onChange={(f, duration) => track(i, { preview: f, duration })} />
            <button type="button" className="text-sm text-mute" disabled={uploads > 0} onClick={() => set("tracks", r.tracks.filter((_, j) => j !== i))}>Удалить трек</button>
          </div>
        ))}
        <button type="button" className="btn btn-line !min-h-10 !text-xs" onClick={() => set("tracks", [...r.tracks, { ...emptyTrack }])}>Добавить трек</button>
      </section>
      <section>
        <h2 className="mb-2 text-xl">Ссылки на площадки</h2>
        {r.links.map((l, i) => (
          <div key={l.platform} className="mb-2">
            <div className="flex flex-wrap gap-2">
              <span className="w-32 self-center text-sm">{l.platform === "RELEASE_LINK" ? "Release Link" : PLATFORMS[l.platform].name}</span>
              <input className="field min-w-0 flex-1" placeholder="https://" aria-label={`Ссылка ${PLATFORMS[l.platform].name}`} value={l.url} onChange={(e) => set("links", r.links.map((x, j) => (j === i ? { ...x, url: e.target.value.trim() } : x)))} />
              <button type="button" className="text-sm text-mute" onClick={() => set("links", r.links.filter((_, j) => j !== i))}>Убрать</button>
            </div>
            {l.url && platformUrlError(l.platform, l.url) && <p className="text-sm text-danger">{platformUrlError(l.platform, l.url)}</p>}
          </div>
        ))}
        <select className="field !w-auto" aria-label="Добавить площадку" value="" onChange={(e) => e.target.value && set("links", [...r.links, { platform: e.target.value as PlatformKey, url: "", label: "" }])}>
          <option value="">Добавить площадку…</option>{unused.map((p) => <option key={p} value={p}>{p === "RELEASE_LINK" ? "Release Link" : PLATFORMS[p].name}</option>)}
        </select>
      </section>
      <section className="space-y-2">
        <Label text="Статус"><select className="field !w-auto" name="status" value={r.status} onChange={(e) => set("status", e.target.value as Status)}>{Object.entries(STATUS_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Label>
        <Check checked={r.announce} onChange={(v) => set("announce", v)} text="Показывать в Upcoming до выхода (без превью и ссылок)" />
        <Check checked={r.notify} onChange={(v) => set("notify", v)} text="Написать в Telegram-канал при выходе" />
        <Check checked={r.featured} onChange={(v) => set("featured", v)} text="Featured Release на главной" />
      </section>
      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-line bg-ink py-3">
        {status && <div className="w-full">{status}</div>}
        <button type="button" className="btn btn-acid cut" disabled={busy || uploads > 0} onClick={() => onSave(finished())}>{uploads ? "Идёт загрузка…" : busy ? "Сохраняем…" : "Сохранить"}</button>
        <button type="button" className="btn btn-line" onClick={() => setPreview(true)}>Предпросмотр</button>
        <button type="button" className="btn btn-line" onClick={onCancel}>Отмена</button>
        {index >= 0 && <button type="button" className="ml-auto text-sm text-mute" disabled={busy} onClick={() => window.confirm(`Удалить релиз «${r.title}»?`) && onSave(null)}>Удалить</button>}
      </div>
    </div>
  );
}
