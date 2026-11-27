"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { FilterPanel } from "@/components/FilterPanel";
import { ReleaseGrid } from "@/components/ReleaseGrid";
import type { PublicRelease } from "@/static/lib/public";

const slug = (v: string) => v.toLowerCase().trim().replace(/\s+/g, "-");

export function Catalogue({ releases }: { releases: PublicRelease[] }) {
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const genre = params.get("genre"), year = params.get("year"), tab = params.get("tab") ?? "all";
  const genres = [...new Map(releases.filter((r) => r.genre).map((r) => [slug(r.genre!), { slug: slug(r.genre!), name: r.genre! }])).values()];
  const years = [...new Set(releases.map((r) => Number(r.releaseLocal?.slice(0, 4))).filter(Boolean))].sort((a, b) => b - a);
  const result = releases.filter((r) =>
    (tab === "upcoming" ? r.upcoming : tab === "released" ? !r.upcoming : tab === "new" ? !r.upcoming && r.at > Date.now() - 30 * 86_400_000 : true) &&
    (!genre || slug(r.genre ?? "") === genre) && (!year || r.releaseLocal?.startsWith(year)) &&
    (!q || [r.title, r.credit, r.artist.name, r.catalogNumber ?? "", ...(r.upcoming ? [] : r.tracks.flatMap((t) => [t.title, t.credit]))].some((v) => v.toLowerCase().includes(q))));
  if (params.get("sort") === "oldest") result.reverse();
  const filtered = !!(q || genre || year || tab !== "all");
  return (
    <>
      <FilterPanel genres={genres} years={years} />
      <div className="mt-3">
        {result.length ? <ReleaseGrid releases={result} /> : (
          <EmptyState title={filtered ? "Nothing matches" : "The catalogue is empty"} text={filtered ? "Try another search or clear the filters." : "Releases will appear here as soon as they are published."}>
            {filtered && <Link href="/releases" className="btn btn-line">Clear filters</Link>}
          </EmptyState>
        )}
      </div>
    </>
  );
}
