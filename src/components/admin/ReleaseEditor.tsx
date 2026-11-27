"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PLATFORMS, PLATFORM_KEYS, platformUrlError, type PlatformKey } from "@/lib/platforms";
import { formatDuration } from "@/lib/time";
import { ReleaseCard } from "../ReleaseCard";
import { api, ApiError, type Issue } from "./api";
import { Label, STATUS_NAMES } from "./ui";
import { UploadComponent } from "./UploadComponent";

type TrackForm = { uid: string; title: string; mixName: string; artistCredit: string; previewKey: string | null; previewUrl: string | null; duration: number | null };
export type ReleaseForm = {
  title: string; slug: string; artistId: string; artistCredit: string; genreId: string; coverKey: string | null; coverUrl: string | null;
  releaseLocal: string; timezone: string; catalogNumber: string; description: string; status: string;
  announce: boolean; notify: boolean; featured: boolean; tracks: TrackForm[]; links: { platform: PlatformKey; url: string; label: string }[];
};
type Option = { id: string; name: string };

const uid = () => Math.random().toString(36).slice(2);
export const emptyTrack = (): TrackForm => ({ uid: uid(), title: "", mixName: "", artistCredit: "", previewKey: null, previewUrl: null, duration: null });

const HINTS: Record<string, string> = {
  DRAFT: "Виден только в админке.",
  SCHEDULED: "Опубликуется автоматически в указанное время.",
  RELEASED: "Виден всем в каталоге.",
  ARCHIVED: "Скрыт из приложения, данные сохранены.",
};

export function ReleaseEditor({ id, initial, artists, genres }: { id?: string; initial: ReleaseForm; artists: Option[]; genres: Option[] }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const dirty = useRef(false);

  const set = <K extends keyof ReleaseForm>(key: K, value: ReleaseForm[K]) => { dirty.current = true; setMessage(""); setForm((f) => ({ ...f, [key]: value })); };
  const setTrack = (trackUid: string, patch: Partial<TrackForm>) => { dirty.current = true; setForm((f) => ({ ...f, tracks: f.tracks.map((t) => (t.uid === trackUid ? { ...t, ...patch } : t)) })); };
  const move = (i: number, d: number) => { const next = [...form.tracks]; [next[i], next[i + d]] = [next[i + d]!, next[i]!]; set("tracks", next); };
  const err = (path: string) => issues.find((i) => i.path === path)?.message;
  const onBusy = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1));

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const save = async (then?: "preview") => {
    setSaving(true); setIssues([]); setMessage("");
    const payload = {
      ...form,
      tracks: form.tracks.map(({ uid: _u, previewUrl: _p, ...t }) => t),
      links: form.links.filter((l) => l.url.trim()),
    };
    try {
      const result = await api(id ? `/api/admin/releases/${id}` : "/api/admin/releases", id ? "PUT" : "POST", payload);
      dirty.current = false;
      if (then === "preview") router.push(`/admin/releases/${result.id}/preview`);
      else if (!id) router.push(`/admin/releases/${result.id}`);
      setMessage("Сохранено");
      router.refresh();
    } catch (e) {
      setIssues(e instanceof ApiError ? e.issues : []);
      setMessage((e as Error).message);
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!window.confirm(`Удалить релиз «${form.title}»? Это действие нельзя отменить. Чтобы просто скрыть релиз, используйте статус Archived.`)) return;
    try { await api(`/api/admin/releases/${id}`, "DELETE"); dirty.current = false; router.push("/admin"); router.refresh(); }
    catch (e) { setMessage((e as Error).message); }
  };

  const artist = artists.find((a) => a.id === form.artistId);
  const unused = PLATFORM_KEYS.filter((p) => !form.links.some((l) => l.platform === p));

  return (
    <div className="gap-8 xl:grid xl:grid-cols-[minmax(0,1fr)_260px]">
      <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="min-w-0 space-y-8" noValidate>
        <section className="grid gap-4 sm:grid-cols-2">
          <Label text="Название релиза" error={err("title")}><input className="field" name="title" value={form.title} onChange={(e) => set("title", e.target.value)} /></Label>
          <Label text="Основной артист" error={err("artistId")}>
            <select className="field" name="artistId" value={form.artistId} onChange={(e) => set("artistId", e.target.value)}>
              <option value="">Выберите артиста</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Label>
          <Label text="Подпись артистов (для коллабораций)" hint="Например: A & B. Пусто — имя основного артиста."><input className="field" value={form.artistCredit} onChange={(e) => set("artistCredit", e.target.value)} /></Label>
          <Label text="Жанр" hint="Список редактируется в разделе «Жанры».">
            <select className="field" name="genreId" value={form.genreId} onChange={(e) => set("genreId", e.target.value)}>
              <option value="">Без жанра</option>{genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Label>
          <Label text="Каталожный номер" error={err("catalogNumber")}><input className="field" name="catalogNumber" value={form.catalogNumber} onChange={(e) => set("catalogNumber", e.target.value)} /></Label>
          <Label text="Slug (адрес страницы)" error={err("slug")} hint="Пусто — создастся из названия."><input className="field" value={form.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} /></Label>
          <div className="sm:col-span-2"><Label text="Описание"><textarea className="field" rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} /></Label></div>
        </section>

        <section>
          <h2 className="mb-3 text-xl">Обложка</h2>
          <UploadComponent kind="cover" value={form.coverKey} url={form.coverUrl} onBusy={onBusy} onChange={(f) => { set("coverKey", f?.key ?? null); set("coverUrl", f?.url ?? null); }} />
          {err("coverKey") && <p className="mt-1 text-sm text-danger">{err("coverKey")}</p>}
        </section>

        <section>
          <h2 className="mb-3 text-xl">Треки</h2>
          {err("tracks") && <p className="mb-2 text-sm text-danger">{err("tracks")}</p>}
          <ol className="space-y-3">
            {form.tracks.map((t, i) => (
              <li key={t.uid} className="space-y-3 bg-panel p-3">
                <div className="flex items-center justify-between gap-2 text-sm text-mute">
                  <span>Трек {i + 1}{t.previewKey ? `, превью ${formatDuration(t.duration)}` : ""}</span>
                  <span className="flex gap-1">
                    <button type="button" className="size-9 disabled:opacity-30" aria-label={`Поднять трек ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className="size-9 disabled:opacity-30" aria-label={`Опустить трек ${i + 1}`} disabled={i === form.tracks.length - 1} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="px-2 hover:text-danger" onClick={() => set("tracks", form.tracks.filter((x) => x.uid !== t.uid))}>Удалить</button>
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input className="field" placeholder="Название трека" aria-label={`Название трека ${i + 1}`} aria-invalid={!!err(`tracks.${i}.title`)} value={t.title} onChange={(e) => setTrack(t.uid, { title: e.target.value })} />
                  <input className="field" placeholder="Версия (Original Mix)" aria-label={`Версия трека ${i + 1}`} value={t.mixName} onChange={(e) => setTrack(t.uid, { mixName: e.target.value })} />
                  <input className="field" placeholder="Артисты, если отличаются" aria-label={`Артисты трека ${i + 1}`} value={t.artistCredit} onChange={(e) => setTrack(t.uid, { artistCredit: e.target.value })} />
                </div>
                <UploadComponent kind="preview" value={t.previewKey} url={t.previewUrl} onBusy={onBusy} onChange={(f) => setTrack(t.uid, { previewKey: f?.key ?? null, previewUrl: f?.url ?? null, duration: f?.duration ?? null })} />
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-line mt-3" onClick={() => set("tracks", [...form.tracks, emptyTrack()])}>Добавить трек</button>
        </section>

        <section>
          <h2 className="mb-3 text-xl">Ссылки на площадки</h2>
          {err("links") && <p className="mb-2 text-sm text-danger">{err("links")}</p>}
          <div className="space-y-2">
            {form.links.map((l, i) => {
              const problem = l.url ? platformUrlError(l.platform, l.url) : null;
              return (
                <div key={l.platform}>
                  <div className="flex flex-wrap gap-2">
                    <span className="w-32 self-center text-sm">{l.platform === "RELEASE_LINK" ? "Release Link" : PLATFORMS[l.platform].name}</span>
                    <input className="field min-w-0 flex-1" type="url" inputMode="url" placeholder="https://" aria-label={`Ссылка ${PLATFORMS[l.platform].name}`} aria-invalid={!!problem} value={l.url}
                      onChange={(e) => set("links", form.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                    {l.platform === "OTHER" && <input className="field sm:!w-40" placeholder="Текст кнопки" aria-label="Текст кнопки" value={l.label} onChange={(e) => set("links", form.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />}
                    <button type="button" className="px-2 text-sm text-mute hover:text-danger" onClick={() => set("links", form.links.filter((_, j) => j !== i))}>Убрать</button>
                  </div>
                  {problem && <p className="mt-1 text-sm text-danger">{problem}</p>}
                </div>
              );
            })}
          </div>
          {unused.length > 0 && (
            <select className="field mt-3 !w-auto" aria-label="Добавить площадку" value="" onChange={(e) => e.target.value && set("links", [...form.links, { platform: e.target.value as PlatformKey, url: "", label: "" }])}>
              <option value="">Добавить площадку…</option>{unused.map((p) => <option key={p} value={p}>{p === "RELEASE_LINK" ? "Release Link (все площадки)" : PLATFORMS[p].name}</option>)}
            </select>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl">Публикация</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Label text="Статус" hint={HINTS[form.status]}>
              <select className="field" name="status" value={form.status} onChange={(e) => set("status", e.target.value)}>
                {Object.entries(STATUS_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Label>
            <Label text="Дата и время выхода" error={err("releaseLocal")}><input className="field" type="datetime-local" name="releaseLocal" value={form.releaseLocal} onChange={(e) => set("releaseLocal", e.target.value)} /></Label>
            <Label text="Часовой пояс" error={err("timezone")}><input className="field" value={form.timezone} onChange={(e) => set("timezone", e.target.value)} list="tz-list" /></Label>
          </div>
          <datalist id="tz-list">{["Europe/Warsaw", "Europe/London", "Europe/Berlin", "Europe/Moscow", "America/New_York", "UTC"].map((z) => <option key={z} value={z} />)}</datalist>
          {([["announce", "Показывать в Upcoming до выхода (без превью и ссылок)"], ["notify", "Уведомить подписчиков в Telegram при выходе"], ["featured", "Featured Release на главной"]] as const).map(([k, text]) => (
            <label key={k} className="flex min-h-8 items-center gap-3"><input type="checkbox" className="size-5 accent-[#d9f34a]" checked={form[k]} onChange={(e) => set(k, e.target.checked)} />{text}</label>
          ))}
          {err("featured") && <p className="text-sm text-danger">{err("featured")}</p>}
        </section>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t border-line bg-ink py-3">
          <button className="btn btn-acid cut" disabled={saving || uploads > 0}>{saving ? "Сохраняем…" : uploads > 0 ? "Идёт загрузка…" : "Сохранить"}</button>
          <button type="button" className="btn btn-line" disabled={saving || uploads > 0} onClick={() => save("preview")}>Сохранить и посмотреть</button>
          {id && <button type="button" className="ml-auto px-2 text-sm text-mute hover:text-danger" onClick={remove}>Удалить релиз</button>}
          {message && <p role="status" className={`w-full text-sm ${message === "Сохранено" ? "text-acid" : "text-danger"}`}>{message}</p>}
        </div>
      </form>

      <aside className="mt-8 xl:sticky xl:top-6 xl:mt-0 xl:self-start" aria-label="Карточка в каталоге">
        <p className="mb-2 text-sm text-mute">Карточка в каталоге</p>
        <div className="pointer-events-none w-full max-w-[260px]" inert>
          <ReleaseCard release={{ id: "preview", slug: "preview", title: form.title || "Без названия", credit: form.artistCredit || artist?.name || "Артист", coverUrl: form.coverUrl, releaseLocal: form.releaseLocal || null, genre: genres.find((g) => g.id === form.genreId)?.name ?? null, catalogNumber: form.catalogNumber || null, upcoming: form.status === "SCHEDULED", isDemo: false }} />
        </div>
      </aside>
    </div>
  );
}
