"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./api";
import { Label } from "./ui";

type Config = { labelName: string; contact: string; notes: string };
type Result = { summary: { total: number; new: number; created: number; duplicate: number; error: number }; report: { row: number; catalogNumber: string; title: string; result: string; message?: string }[] };
const RESULT: Record<string, string> = { new: "будет создан", created: "создан черновик", duplicate: "уже есть, пропущен", error: "ошибка" };

export function IntegrationPanel({ initial }: { initial: Config }) {
  const router = useRouter();
  const [config, setConfig] = useState(initial);
  const [saved, setSaved] = useState("");
  const [file, setFile] = useState<{ name: string; content: string; format: "csv" | "json" } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [committed, setCommitted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (target: NonNullable<typeof file>, commit: boolean) => {
    setBusy(true); setError("");
    try {
      setResult(await api<Result>("/api/admin/import", "POST", { format: target.format, content: target.content, fileName: target.name, commit }));
      setCommitted(commit);
      if (commit) router.refresh();
    } catch (e) { setError((e as Error).message); setResult(null); }
    finally { setBusy(false); }
  };
  const pick = async (f?: File) => {
    if (!f) return;
    if (f.size > 1_000_000) return setError("Файл больше 1 МБ");
    const next = { name: f.name, content: await f.text(), format: (f.name.toLowerCase().endsWith(".json") ? "json" : "csv") as "csv" | "json" };
    setFile(next); await run(next, false);
  };

  return (
    <div className="max-w-3xl space-y-10">
      <section>
        <h2 className="mb-1 text-xl">Импорт CSV / JSON</h2>
        <p className="mb-3 text-sm text-mute">Сначала файл проверяется без записи. Новые релизы создаются черновиками, существующие каталожные номера не перезаписываются. Это шаблон COOLT, а не формат Proton.</p>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-line" href="/api/admin/import/template">Скачать шаблон CSV</a>
          <label className="btn btn-line">Выбрать файл<input type="file" className="sr-only" accept=".csv,.json" data-testid="import-file" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </div>
        {busy && <p role="status" className="mt-3 text-sm text-mute">Проверяем…</p>}
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
        {result && file && (
          <div className="mt-4">
            <p role="status">{file.name}: всего {result.summary.total}, {committed ? `создано ${result.summary.created}` : `новых ${result.summary.new}`}, дублей {result.summary.duplicate}, ошибок {result.summary.error}.</p>
            <ul className="mt-2 max-h-72 overflow-auto text-sm">
              {result.report.map((r) => <li key={r.row} className="border-b border-line py-2">{r.row}. {r.catalogNumber} {r.title}: <span className={r.result === "error" ? "text-danger" : "text-acid"}>{RESULT[r.result]}</span>{r.message && <span className="block text-mute">{r.message}</span>}</li>)}
            </ul>
            {!committed && result.summary.new > 0 && <button type="button" className="btn btn-acid cut mt-3" disabled={busy} onClick={() => run(file, true)}>Создать черновики: {result.summary.new}</button>}
          </div>
        )}
      </section>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/admin/integrations", "PUT", config); setSaved("Сохранено"); } catch (x) { setSaved((x as Error).message); } }}>
        <h2 className="text-xl">Подготовка подключения Proton</h2>
        <p className="text-sm text-mute">Только справочная информация. Не вводите сюда пароли и ключи Proton.</p>
        <Label text="Название лейбла в Proton"><input className="field" value={config.labelName} onChange={(e) => setConfig({ ...config, labelName: e.target.value })} /></Label>
        <Label text="Контакт ответственного за доступ"><input className="field" value={config.contact} onChange={(e) => setConfig({ ...config, contact: e.target.value })} /></Label>
        <Label text="Заметки: ответы Proton, доступные выгрузки"><textarea className="field" rows={4} value={config.notes} onChange={(e) => setConfig({ ...config, notes: e.target.value })} /></Label>
        <button className="btn btn-line">Сохранить</button>
        {saved && <p role="status" className="text-sm text-mute">{saved}</p>}
      </form>
    </div>
  );
}
