"use client";

import type { Link } from "@/static/lib/content";

export const Check = ({ checked, onChange, text }: { checked: boolean; onChange: (v: boolean) => void; text: string }) => (
  <label className="flex min-h-8 items-center gap-3"><input type="checkbox" className="size-5 accent-[#d9f34a]" checked={checked} onChange={(e) => onChange(e.target.checked)} />{text}</label>
);

export function LinksField({ links, onChange }: { links: Link[]; onChange: (links: Link[]) => void }) {
  const patch = (i: number, p: Partial<Link>) => onChange(links.map((l, j) => (j === i ? { ...l, ...p } : l)));
  return (
    <div>
      {links.map((l, i) => (
        <div key={i} className="mb-2 flex flex-wrap gap-2">
          <input className="field !w-36" placeholder="Название" aria-label="Название ссылки" value={l.label} onChange={(e) => patch(i, { label: e.target.value })} />
          <input className="field min-w-0 flex-1" placeholder="https://" aria-label="Адрес ссылки" value={l.url} onChange={(e) => patch(i, { url: e.target.value.trim() })} />
          <button type="button" className="text-sm text-mute" onClick={() => onChange(links.filter((_, j) => j !== i))}>Убрать</button>
        </div>
      ))}
      <button type="button" className="btn btn-line !min-h-10 !text-xs" onClick={() => onChange([...links, { label: "", url: "" }])}>Добавить ссылку</button>
    </div>
  );
}
