"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./api";

export function GenreManager({ genres }: { genres: { id: string; name: string; count: number }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => { setError(""); try { await fn(); router.refresh(); return true; } catch (e) { setError((e as Error).message); return false; } };
  return (
    <div className="max-w-xl">
      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api("/api/admin/genres", "POST", { name }))) setName(""); }}>
        <input className="field" placeholder="Новый жанр" aria-label="Новый жанр" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-acid cut" disabled={!name.trim()}>Добавить</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <ul className="mt-5">
        {genres.map((g) => (
          <li key={g.id} className="flex items-center gap-3 border-b border-line py-3">
            <span className="flex-1">{g.name} <span className="text-sm text-mute">релизов: {g.count}</span></span>
            <button type="button" className="text-sm text-mute hover:text-white" onClick={() => { const next = window.prompt("Новое название", g.name)?.trim(); if (next) void run(() => api(`/api/admin/genres/${g.id}`, "PUT", { name: next })); }}>Переименовать</button>
            <button type="button" className="text-sm text-mute hover:text-danger" onClick={() => { if (window.confirm(`Удалить жанр «${g.name}»? У релизов он станет пустым.`)) void run(() => api(`/api/admin/genres/${g.id}`, "DELETE")); }}>Удалить</button>
          </li>
        ))}
        {!genres.length && <li className="text-mute">Жанров пока нет.</li>}
      </ul>
    </div>
  );
}
