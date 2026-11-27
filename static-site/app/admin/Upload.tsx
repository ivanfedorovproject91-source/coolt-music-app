"use client";

import { useState } from "react";
import { rawMediaUrl, uploadMedia } from "@/static/lib/github";

type Props = { token: string; kind: "covers" | "photos" | "previews"; value: string; onChange: (file: string, duration: number | null) => void; onBusy: (busy: boolean) => void };

/** Crops to a square and re-encodes, which also strips photo metadata. */
async function squareJpeg(file: File): Promise<Uint8Array> {
  const image = await createImageBitmap(file).catch(() => { throw new Error("Это не изображение JPEG, PNG или WebP"); });
  const side = Math.min(image.width, image.height);
  if (side < 500) throw new Error("Минимальный размер изображения — 500×500");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(side, 1400);
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  return new Uint8Array(await blob!.arrayBuffer());
}

/** The browser must be able to decode the file; that also gives its duration. */
function audioDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(), url = URL.createObjectURL(file);
    const fail = () => { URL.revokeObjectURL(url); reject(new Error("Не удалось прочитать аудио")); };
    audio.onerror = fail;
    audio.onloadedmetadata = () => { if (!Number.isFinite(audio.duration) || audio.duration <= 0) return fail(); URL.revokeObjectURL(url); resolve(Math.round(audio.duration)); };
    audio.src = url;
  });
}

export function Upload({ token, kind, value, onChange, onBusy }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [local, setLocal] = useState("");
  const isAudio = kind === "previews";

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true); onBusy(true); setError("");
    try {
      if (file.size > (isAudio ? 10 : 15) * 1024 * 1024) throw new Error(`Файл больше ${isAudio ? 10 : 15} МБ`);
      let bytes: Uint8Array, ext = "jpg", duration: number | null = null;
      if (isAudio) {
        ext = file.name.split(".").pop()!.toLowerCase();
        if (!["mp3", "m4a", "aac", "ogg", "wav"].includes(ext)) throw new Error("Поддерживаются MP3, M4A, AAC, OGG и WAV");
        duration = await audioDuration(file);
        bytes = new Uint8Array(await file.arrayBuffer());
      } else bytes = await squareJpeg(file);
      const name = `${kind}/${crypto.randomUUID()}.${ext}`;
      await uploadMedia(token, name, bytes);
      setLocal(URL.createObjectURL(isAudio ? file : new Blob([bytes as BlobPart], { type: "image/jpeg" })));
      onChange(name, duration);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); onBusy(false); }
  };

  const src = local || (value ? rawMediaUrl(value) : "");
  return (
    <div>
      {value && (isAudio ? <audio controls preload="none" src={src} className="mb-2 h-10 w-full" />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={src} alt="Загруженное изображение" className="mb-2 size-36 object-cover" />)}
      <label className={`btn btn-line !min-h-10 !text-xs ${busy ? "opacity-50" : ""}`}>
        {busy ? "Загружаем…" : `${value ? "Заменить" : "Загрузить"} ${isAudio ? "превью" : kind === "covers" ? "обложку" : "фото"}`}
        <input type="file" className="sr-only" disabled={busy} data-testid={`upload-${kind}`} accept={isAudio ? ".mp3,.m4a,.aac,.ogg,.wav,audio/*" : "image/jpeg,image/png,image/webp"} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {value && <button type="button" className="ml-3 text-sm text-mute" onClick={() => { setLocal(""); onChange("", null); }}>Убрать</button>}
      {isAudio && <p className="mt-1 text-xs text-mute">Только короткий фрагмент, на который у лейбла есть права. До 10 МБ.</p>}
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}
