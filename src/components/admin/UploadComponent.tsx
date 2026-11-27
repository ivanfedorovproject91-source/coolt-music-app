"use client";

import { useState } from "react";
import { api } from "./api";

export type Uploaded = { key: string; url: string; duration: number | null };

type Props = { kind: "cover" | "photo" | "preview"; value: string | null; url: string | null; onChange: (file: Uploaded | null) => void; onBusy?: (busy: boolean) => void };

export function UploadComponent({ kind, value, url, onChange, onBusy }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const audio = kind === "preview";
  const maxMb = audio ? 20 : 10;
  const noun = audio ? "аудиопревью" : kind === "cover" ? "обложку" : "фото";

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > maxMb * 1024 * 1024) return setError(`Файл больше ${maxMb} МБ`);
    setBusy(true); onBusy?.(true); setError("");
    const form = new FormData();
    form.set("kind", kind); form.set("file", file);
    try { onChange(await api<Uploaded>("/api/admin/upload", "POST", form)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); onBusy?.(false); }
  };

  return (
    <div>
      {value && url && (audio ? <audio controls preload="none" src={url} className="mb-2 h-10 w-full" />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={url} alt="Загруженное изображение" className="mb-2 aspect-square w-40 object-cover" />)}
      <div className="flex flex-wrap items-center gap-3">
        <label className={`btn btn-line !min-h-10 !text-xs ${busy ? "opacity-50" : ""}`}>
          {busy ? "Загружаем…" : `${value ? "Заменить" : "Загрузить"} ${noun}`}
          <input type="file" className="sr-only" disabled={busy} data-testid={`upload-${kind}`}
            accept={audio ? ".mp3,.m4a,.aac,.ogg,.wav,audio/*" : "image/jpeg,image/png,image/webp"}
            onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {value && <button type="button" className="text-sm text-mute hover:text-danger" onClick={() => onChange(null)}>Убрать</button>}
      </div>
      <p className="mt-1 text-xs text-[#777]">{audio ? `MP3, M4A, AAC, OGG, WAV до ${maxMb} МБ. Загружайте только фрагмент, на который у лейбла есть права.` : `JPEG, PNG, WebP до ${maxMb} МБ, от 500×500, лучше квадрат 3000×3000.`}</p>
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}
