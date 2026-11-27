"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { SearchBar } from "./SearchBar";

const TABS = [["all", "All"], ["new", "New"], ["released", "Released"], ["upcoming", "Upcoming"]] as const;

/** Filter state lives in the URL, so back navigation and shared links keep it. */
export function FilterPanel({ genres, years }: { genres: { slug: string; name: string }[]; years: number[] }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const latest = useRef(params.toString());
  latest.current = params.toString();

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(latest.current);
    if (value) next.set(key, value); else next.delete(key);
    next.delete("page");
    latest.current = next.toString();
    startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  };

  useEffect(() => {
    if (query === (new URLSearchParams(latest.current).get("q") ?? "")) return;
    const t = setTimeout(() => update("q", query), 300);
    return () => clearTimeout(t);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const tab = params.get("tab") ?? "all";
  return (
    <div className="space-y-3" aria-busy={pending}>
      <SearchBar value={query} onChange={setQuery} placeholder="Search track, artist or catalogue no." />
      <div role="group" aria-label="Release status" className="flex gap-5 overflow-x-auto border-b border-line">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => update("tab", id === "all" ? "" : id)}
            className={`min-h-11 shrink-0 border-b-2 font-display ${tab === id ? "border-acid" : "border-transparent text-mute"}`}>{label}</button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <select className="field !text-sm" aria-label="Genre" value={params.get("genre") ?? ""} onChange={(e) => update("genre", e.target.value)}>
          <option value="">All genres</option>{genres.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
        </select>
        <select className="field !text-sm" aria-label="Year" value={params.get("year") ?? ""} onChange={(e) => update("year", e.target.value)}>
          <option value="">All years</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select className="field !text-sm" aria-label="Sort by date" value={params.get("sort") ?? ""} onChange={(e) => update("sort", e.target.value)}>
          <option value="">Newest</option><option value="oldest">Oldest</option>
        </select>
      </div>
      <p className="h-4 text-xs text-mute" role="status">{pending ? "Updating…" : ""}</p>
    </div>
  );
}
